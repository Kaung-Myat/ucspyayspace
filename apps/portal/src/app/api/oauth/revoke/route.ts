import { NextResponse } from "next/server";
import {
  getOAuthClientByClientId,
  revokeOAuthToken,
  sha256Hex,
  timingSafeEqual,
} from "@/lib/oauth";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "no-store",
  Pragma: "no-cache",
};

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
      const form = new URLSearchParams(await request.text());
      form.forEach((v, k) => {
        params[k] = v;
      });
    }
  } catch {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Unable to parse revocation body." },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const token = (params.token ?? "").trim();
  if (!token) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "token parameter is required." },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const basic = parseBasicAuth(request.headers.get("authorization"));
  const clientId = (basic.clientId ?? params.client_id ?? "").trim();
  const clientSecret = (basic.clientSecret ?? params.client_secret ?? "").trim();

  try {
    if (clientId && clientSecret) {
      const client = await getOAuthClientByClientId(clientId);
      if (!client) {
        return NextResponse.json(
          { error: "invalid_client", error_description: "Unknown client." },
          { status: 401, headers: CORS_HEADERS },
        );
      }
      const providedHash = await sha256Hex(clientSecret);
      if (!timingSafeEqual(providedHash, client.client_secret_hash)) {
        return NextResponse.json(
          { error: "invalid_client", error_description: "Invalid client_secret." },
          { status: 401, headers: CORS_HEADERS },
        );
      }
    }

    await revokeOAuthToken(token, clientId || undefined);
    // Per RFC 7009, always respond 200 OK even if token was already expired/unknown
    return NextResponse.json({}, { status: 200, headers: CORS_HEADERS });
  } catch (err) {
    console.error("[oauth/revoke] error:", err);
    return NextResponse.json(
      { error: "server_error", error_description: "Failed to revoke token." },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
