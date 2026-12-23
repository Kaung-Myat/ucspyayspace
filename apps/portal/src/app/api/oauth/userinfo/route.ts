import { NextResponse } from "next/server";
import { getUserInfoFromAccessToken } from "@/lib/oauth";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Cache-Control": "no-store",
};

function extractBearer(request: Request): string | null {
  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    return token.length > 0 ? token : null;
  }
  return null;
}

async function handleUserInfo(request: Request) {
  const token = extractBearer(request);
  if (!token) {
    return NextResponse.json(
      { error: "invalid_token", error_description: "Missing Bearer access token." },
      { status: 401, headers: CORS_HEADERS },
    );
  }

  try {
    const claims = await getUserInfoFromAccessToken(token);
    if (!claims) {
      return NextResponse.json(
        { error: "invalid_token", error_description: "Access token is invalid or expired." },
        { status: 401, headers: CORS_HEADERS },
      );
    }

    return NextResponse.json(claims, { headers: CORS_HEADERS });
  } catch (err) {
    console.error("[oauth/userinfo] error:", err);
    return NextResponse.json(
      { error: "server_error", error_description: "Failed to load user profile." },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}

export async function GET(request: Request) {
  return handleUserInfo(request);
}

export async function POST(request: Request) {
  return handleUserInfo(request);
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
