export type UCSPyayScope = "openid" | "profile" | "email";

export interface UCSPyayAuthConfig {
  /** OAuth Client ID (e.g. "ucs_...") from Developer Console */
  clientId: string;
  /** OAuth Client Secret (e.g. "ucss_..."). Optional for public PKCE clients. */
  clientSecret?: string;
  /** Exact callback URL registered in Developer Console */
  redirectUri: string;
  /** OIDC issuer URL. Defaults to your UCSPyaySpace root domain. */
  issuer?: string;
  /** Default scopes requested. Defaults to ["openid", "profile", "email"]. */
  scopes?: UCSPyayScope[];
}

export interface UCSPyayUser {
  sub: string;
  email?: string;
  email_verified?: boolean;
  student_email?: string;
  name?: string;
  picture?: string;
  preferred_username?: string;
  role?: "student" | "admin" | string;
  subdomain?: string;
  [key: string]: unknown;
}

export interface UCSPyayTokenResponse {
  access_token: string;
  token_type: "Bearer" | string;
  expires_in: number;
  scope: string;
  id_token?: string;
}

export interface AuthorizationUrlOptions {
  scopes?: UCSPyayScope[];
  state?: string;
  nonce?: string;
  /** Disable PKCE (enabled with S256 by default). */
  usePkce?: boolean;
  redirectUri?: string;
}

export interface AuthorizationUrlResult {
  url: string;
  state: string;
  nonce: string;
  codeVerifier?: string;
  codeChallenge?: string;
}

export interface VerifyIdTokenResult {
  header: Record<string, unknown>;
  payload: Record<string, unknown> & {
    iss?: string;
    aud?: string;
    exp?: number;
    iat?: number;
    nonce?: string;
    sub?: string;
  };
}

export class UCSPyayAuthError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(message: string, code = "oauth_error", status?: number) {
    super(message);
    this.name = "UCSPyayAuthError";
    this.code = code;
    this.status = status;
  }
}

type JwkWithKid = JsonWebKey & { kid?: string };

const DEFAULT_ISSUER = "https://ucspyay.space";

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(input: string): T {
  const text = new TextDecoder().decode(base64UrlToBytes(input));
  return JSON.parse(text) as T;
}

function randomBase64Url(byteLength = 24): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

async function createPkcePair(): Promise<{ codeVerifier: string; codeChallenge: string }> {
  const codeVerifier = randomBase64Url(32);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier),
  );
  return {
    codeVerifier,
    codeChallenge: bytesToBase64Url(new Uint8Array(digest)),
  };
}

/**
 * Create a zero-dependency UCSPyaySpace OAuth 2.0 / OIDC client.
 * Works on Node.js 18+, Bun, Next.js, Express.js, and Cloudflare Workers.
 */
export function createUCSPyayAuth(config: UCSPyayAuthConfig) {
  const issuer = (config.issuer ?? DEFAULT_ISSUER).replace(/\/+$/, "");
  const defaultScopes: UCSPyayScope[] = config.scopes ?? ["openid", "profile", "email"];

  if (!config.clientId) {
    throw new UCSPyayAuthError("clientId is required", "invalid_config");
  }
  if (!config.redirectUri) {
    throw new UCSPyayAuthError("redirectUri is required", "invalid_config");
  }

  let cachedJwks: { keys: JwkWithKid[]; fetchedAt: number } | null = null;
  const JWKS_CACHE_MS = 5 * 60 * 1000;

  async function fetchJwks(forceRefresh = false): Promise<JwkWithKid[]> {
    if (
      !forceRefresh &&
      cachedJwks &&
      Date.now() - cachedJwks.fetchedAt < JWKS_CACHE_MS
    ) {
      return cachedJwks.keys;
    }

    const res = await fetch(`${issuer}/.well-known/jwks.json`);
    if (!res.ok) {
      throw new UCSPyayAuthError(
        `Failed to fetch JWKS (${res.status})`,
        "jwks_fetch_failed",
        res.status,
      );
    }
    const data = (await res.json()) as { keys?: JwkWithKid[] };
    const keys = Array.isArray(data.keys) ? data.keys : [];
    cachedJwks = { keys, fetchedAt: Date.now() };
    return keys;
  }

  return {
    issuer,
    clientId: config.clientId,
    redirectUri: config.redirectUri,

    /** Fetch OpenID Connect discovery metadata. */
    async getDiscovery(): Promise<Record<string, unknown>> {
      const res = await fetch(`${issuer}/.well-known/openid-configuration`);
      if (!res.ok) {
        throw new UCSPyayAuthError(
          `Failed to fetch OIDC discovery (${res.status})`,
          "discovery_failed",
          res.status,
        );
      }
      return (await res.json()) as Record<string, unknown>;
    },

    /**
     * Build the /oauth/authorize URL with random state, nonce, and PKCE S256.
     */
    async createAuthorizationUrl(
      options: AuthorizationUrlOptions = {},
    ): Promise<AuthorizationUrlResult> {
      const state = options.state ?? randomBase64Url(16);
      const nonce = options.nonce ?? randomBase64Url(16);
      const scopes = options.scopes ?? defaultScopes;
      const redirectUri = options.redirectUri ?? config.redirectUri;
      const usePkce = options.usePkce !== false;

      const authUrl = new URL(`${issuer}/oauth/authorize`);
      authUrl.searchParams.set("client_id", config.clientId);
      authUrl.searchParams.set("redirect_uri", redirectUri);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("scope", scopes.join(" "));
      authUrl.searchParams.set("state", state);
      authUrl.searchParams.set("nonce", nonce);

      if (usePkce) {
        const { codeVerifier, codeChallenge } = await createPkcePair();
        authUrl.searchParams.set("code_challenge", codeChallenge);
        authUrl.searchParams.set("code_challenge_method", "S256");
        return {
          url: authUrl.toString(),
          state,
          nonce,
          codeVerifier,
          codeChallenge,
        };
      }

      return { url: authUrl.toString(), state, nonce };
    },

    /** Exchange an authorization code for access_token & RS256 id_token. */
    async exchangeCode(params: {
      code: string;
      codeVerifier?: string;
      redirectUri?: string;
    }): Promise<UCSPyayTokenResponse> {
      const body = new URLSearchParams({
        grant_type: "authorization_code",
        code: params.code,
        redirect_uri: params.redirectUri ?? config.redirectUri,
        client_id: config.clientId,
      });

      if (config.clientSecret) {
        body.set("client_secret", config.clientSecret);
      }
      if (params.codeVerifier) {
        body.set("code_verifier", params.codeVerifier);
      }

      const res = await fetch(`${issuer}/api/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });

      const data = (await res.json()) as Record<string, unknown>;
      if (!res.ok || typeof data.access_token !== "string") {
        throw new UCSPyayAuthError(
          typeof data.error_description === "string"
            ? data.error_description
            : `Token exchange failed (${res.status})`,
          typeof data.error === "string" ? data.error : "token_exchange_failed",
          res.status,
        );
      }

      return data as unknown as UCSPyayTokenResponse;
    },

    /** Fetch the authenticated student profile from /api/oauth/userinfo. */
    async getUserInfo(accessToken: string): Promise<UCSPyayUser> {
      const res = await fetch(`${issuer}/api/oauth/userinfo`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = (await res.json()) as Record<string, unknown>;
      if (!res.ok || typeof data.sub !== "string") {
        throw new UCSPyayAuthError(
          typeof data.error_description === "string"
            ? data.error_description
            : `Failed to fetch user info (${res.status})`,
          typeof data.error === "string" ? data.error : "userinfo_failed",
          res.status,
        );
      }
      return data as UCSPyayUser;
    },

    /** Verify an RS256 id_token against /.well-known/jwks.json using Web Crypto. */
    async verifyIdToken(
      idToken: string,
      options: { nonce?: string } = {},
    ): Promise<VerifyIdTokenResult> {
      const parts = idToken.split(".");
      if (parts.length !== 3) {
        throw new UCSPyayAuthError("Malformed ID token", "invalid_id_token");
      }

      const [headerB64, payloadB64, signatureB64] = parts;
      const header = decodeBase64UrlJson<Record<string, unknown>>(headerB64);
      const payload = decodeBase64UrlJson<VerifyIdTokenResult["payload"]>(payloadB64);

      if (header.alg !== "RS256") {
        throw new UCSPyayAuthError(
          `Unsupported ID token algorithm: ${String(header.alg)}`,
          "invalid_id_token",
        );
      }

      const kid = typeof header.kid === "string" ? header.kid : undefined;
      let keys = await fetchJwks(false);
      let jwk = keys.find((k) => !kid || k.kid === kid);

      // Retry once with refreshed JWKS in case signing key rotated
      if (!jwk) {
        keys = await fetchJwks(true);
        jwk = keys.find((k) => !kid || k.kid === kid);
      }

      if (!jwk) {
        throw new UCSPyayAuthError(
          "No matching signing key found in JWKS",
          "invalid_id_token",
        );
      }

      const cryptoKey = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );

      const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
      const sigBytes = base64UrlToBytes(signatureB64);
      const verified = await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        cryptoKey,
        sigBytes.buffer.slice(
          sigBytes.byteOffset,
          sigBytes.byteOffset + sigBytes.byteLength,
        ) as ArrayBuffer,
        signedData,
      );

      if (!verified) {
        throw new UCSPyayAuthError(
          "ID token signature verification failed",
          "invalid_id_token",
        );
      }

      const now = Math.floor(Date.now() / 1000);
      if (payload.iss !== issuer) {
        throw new UCSPyayAuthError("ID token issuer mismatch", "invalid_id_token");
      }
      if (payload.aud !== config.clientId) {
        throw new UCSPyayAuthError("ID token audience mismatch", "invalid_id_token");
      }
      if (typeof payload.exp === "number" && payload.exp < now) {
        throw new UCSPyayAuthError("ID token has expired", "invalid_id_token");
      }
      if (options.nonce && payload.nonce !== options.nonce) {
        throw new UCSPyayAuthError("ID token nonce mismatch", "invalid_id_token");
      }

      return { header, payload };
    },

    /**
     * All-in-one callback helper: checks state, exchanges code, verifies id_token,
     * and fetches the student profile.
     */
    async handleCallback(params: {
      code: string;
      state?: string | null;
      expectedState?: string | null;
      codeVerifier?: string;
      nonce?: string;
      redirectUri?: string;
    }): Promise<{
      user: UCSPyayUser;
      tokens: UCSPyayTokenResponse;
      idToken?: VerifyIdTokenResult;
    }> {
      if (params.expectedState && params.state !== params.expectedState) {
        throw new UCSPyayAuthError("OAuth state mismatch", "state_mismatch", 400);
      }

      const tokens = await this.exchangeCode({
        code: params.code,
        codeVerifier: params.codeVerifier,
        redirectUri: params.redirectUri,
      });

      const [user, idToken] = await Promise.all([
        this.getUserInfo(tokens.access_token),
        tokens.id_token
          ? this.verifyIdToken(tokens.id_token, { nonce: params.nonce })
          : Promise.resolve(undefined),
      ]);

      return { user, tokens, idToken };
    },
  };
}
