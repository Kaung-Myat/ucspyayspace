import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  buildOidcClaims,
  consumeRefreshToken,
  createAccessToken,
  createRefreshToken,
  getOAuthClientByClientId,
  getOAuthIssuer,
  ID_TOKEN_TTL_SECONDS,
  normalizeScopes,
  recordOAuthUsageEvent,
  sha256Hex,
  signIdToken,
  timingSafeEqual,
  verifyPkce,
} from "@/lib/oauth";

interface OAuthCodeRow {
  code_hash: string;
  client_id: string;
  user_id: string;
  redirect_uri: string;
  scope: string;
  nonce: string | null;
  code_challenge: string | null;
  code_challenge_method: string | null;
  expires_at: number;
  used_at: number | null;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "no-store",
  Pragma: "no-cache",
};

function oauthError(error: string, description: string, status = 400) {
  return NextResponse.json(
    { error, error_description: description },
    { status, headers: CORS_HEADERS },
  );
}

function parseBasicAuth(header: string | null): { clientId?: string; clientSecret?: string } {
  if (!header || !header.toLowerCase().startsWith("basic ")) return {};
  try {
    const decoded = atob(header.slice(6).trim());
    const idx = decoded.indexOf(":");
    if (idx === -1) return {};
    return {
      clientId: decodeURIComponent(decoded.slice(0, idx)),
      clientSecret: decodeURIComponent(decoded.slice(idx + 1)),
    };
  } catch {
    return {};
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  let params: Record<string, string> = {};

  try {
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = new URLSearchParams(await request.text());
      form.forEach((v, k) => {
        params[k] = v;
      });
    } else if (contentType.includes("application/json")) {
      const json = (await request.json()) as Record<string, unknown>;
      for (const [k, v] of Object.entries(json)) {
        if (typeof v === "string") params[k] = v;
      }
    } else {
      const text = await request.text();
      const form = new URLSearchParams(text);
      form.forEach((v, k) => {
        params[k] = v;
      });
    }
  } catch {
    return oauthError("invalid_request", "Unable to parse token request body.");
  }

  const grantType = params.grant_type ?? "";
  if (grantType !== "authorization_code" && grantType !== "refresh_token") {
    return oauthError(
      "unsupported_grant_type",
      "Only authorization_code and refresh_token grants are supported.",
    );
  }

  const basic = parseBasicAuth(request.headers.get("authorization"));
  const clientId = (basic.clientId ?? params.client_id ?? "").trim();
  const clientSecret = (basic.clientSecret ?? params.client_secret ?? "").trim();

  if (!clientId) {
    return oauthError("invalid_request", "client_id is required.");
  }

  try {
    const client = await getOAuthClientByClientId(clientId);
    if (!client || client.is_active !== 1) {
      return oauthError("invalid_client", "Unknown or inactive client.", 401);
    }

    const now = Math.floor(Date.now() / 1000);

    // Handle refresh_token grant
    if (grantType === "refresh_token") {
      const refreshTokenInput = (params.refresh_token ?? "").trim();
      if (!refreshTokenInput) {
        return oauthError("invalid_request", "refresh_token is required.");
      }

      if (clientSecret) {
        const providedHash = await sha256Hex(clientSecret);
        if (!timingSafeEqual(providedHash, client.client_secret_hash)) {
          return oauthError("invalid_client", "Invalid client_secret.", 401);
        }
      }

      const consumed = await consumeRefreshToken(refreshTokenInput, client.client_id);
      if (!consumed) {
        return oauthError(
          "invalid_grant",
          "Refresh token is invalid, expired, or has been revoked.",
        );
      }

      const scopes = normalizeScopes(consumed.scope);
      const scopeString = scopes.join(" ");
      const [{ accessToken, expiresIn }, newRefreshToken] = await Promise.all([
        createAccessToken({
          clientId: client.client_id,
          userId: consumed.userId,
          scope: scopeString,
        }),
        createRefreshToken({
          clientId: client.client_id,
          userId: consumed.userId,
          scope: scopeString,
        }),
      ]);

      await recordOAuthUsageEvent({
        clientId: client.client_id,
        userId: consumed.userId,
        eventType: "refresh",
      });

      const responseBody: Record<string, unknown> = {
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: expiresIn,
        scope: scopeString,
      };
      if (newRefreshToken) {
        responseBody.refresh_token = newRefreshToken;
      }

      if (scopes.includes("openid")) {
        const issuer = await getOAuthIssuer();
        const userClaims = await buildOidcClaims(consumed.userId, scopes);
        if (userClaims) {
          responseBody.id_token = await signIdToken({
            ...userClaims,
            iss: issuer,
            aud: client.client_id,
            iat: now,
            exp: now + ID_TOKEN_TTL_SECONDS,
          });
        }
      }

      return NextResponse.json(responseBody, { headers: CORS_HEADERS });
    }

    // Handle authorization_code grant
    const code = (params.code ?? "").trim();
    const redirectUri = (params.redirect_uri ?? "").trim();
    const codeVerifier = (params.code_verifier ?? "").trim();

    if (!code) {
      return oauthError("invalid_request", "code is required.");
    }

    const db = await getDb();
    const codeHash = await sha256Hex(code);
    const codeRow = await db
      .prepare(
        `SELECT code_hash, client_id, user_id, redirect_uri, scope, nonce,
                code_challenge, code_challenge_method, expires_at, used_at
         FROM oauth_codes
         WHERE code_hash = ?
         LIMIT 1`,
      )
      .bind(codeHash)
      .first<OAuthCodeRow>();

    if (!codeRow) {
      return oauthError("invalid_grant", "Authorization code not found.");
    }

    if (codeRow.used_at !== null) {
      return oauthError("invalid_grant", "Authorization code has already been used.");
    }
    if (codeRow.expires_at < now) {
      return oauthError("invalid_grant", "Authorization code has expired.");
    }
    if (codeRow.client_id !== client.client_id) {
      return oauthError("invalid_grant", "Authorization code was issued to another client.");
    }
    if (redirectUri && codeRow.redirect_uri !== redirectUri) {
      return oauthError("invalid_grant", "redirect_uri mismatch.");
    }

    // Authenticate client: allow public PKCE clients without secret, otherwise verify secret
    if (clientSecret) {
      const providedHash = await sha256Hex(clientSecret);
      if (!timingSafeEqual(providedHash, client.client_secret_hash)) {
        return oauthError("invalid_client", "Invalid client_secret.", 401);
      }
    } else if (!codeRow.code_challenge) {
      return oauthError("invalid_client", "client_secret is required when PKCE is not used.", 401);
    }

    const pkceOk = await verifyPkce(
      codeVerifier || null,
      codeRow.code_challenge,
      codeRow.code_challenge_method,
    );
    if (!pkceOk) {
      return oauthError("invalid_grant", "Invalid PKCE code_verifier.");
    }

    // Mark authorization code as used (single-use)
    await db
      .prepare("UPDATE oauth_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL")
      .bind(now, codeHash)
      .run();

    const scopes = normalizeScopes(codeRow.scope);
    const scopeString = scopes.join(" ");
    const [{ accessToken, expiresIn }, refreshToken] = await Promise.all([
      createAccessToken({
        clientId: client.client_id,
        userId: codeRow.user_id,
        scope: scopeString,
      }),
      createRefreshToken({
        clientId: client.client_id,
        userId: codeRow.user_id,
        scope: scopeString,
      }),
    ]);

    await recordOAuthUsageEvent({
      clientId: client.client_id,
      userId: codeRow.user_id,
      eventType: "token",
    });

    const responseBody: Record<string, unknown> = {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: expiresIn,
      scope: scopeString,
    };
    if (refreshToken) {
      responseBody.refresh_token = refreshToken;
    }

    if (scopes.includes("openid")) {
      const issuer = await getOAuthIssuer();
      const userClaims = await buildOidcClaims(codeRow.user_id, scopes);
      if (userClaims) {
        const idPayload: Record<string, unknown> = {
          ...userClaims,
          iss: issuer,
          aud: client.client_id,
          iat: now,
          exp: now + ID_TOKEN_TTL_SECONDS,
        };
        if (codeRow.nonce) {
          idPayload.nonce = codeRow.nonce;
        }
        responseBody.id_token = await signIdToken(idPayload);
      }
    }

    return NextResponse.json(responseBody, { headers: CORS_HEADERS });
  } catch (err) {
    console.error("[oauth/token] error:", err);
    return oauthError("server_error", "Internal server error while issuing token.", 500);
  }
}
