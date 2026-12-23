import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  createAuthorizationCode,
  getOAuthClientByClientId,
  isMigrationMissingError,
  normalizeScopes,
  validateRedirectUri,
} from "@/lib/oauth";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: {
    decision?: string;
    client_id?: string;
    redirect_uri?: string;
    scope?: string;
    state?: string;
    nonce?: string;
    code_challenge?: string;
    code_challenge_method?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const clientId = (body.client_id ?? "").trim();
  const redirectUri = (body.redirect_uri ?? "").trim();
  const decision = body.decision === "approve" ? "approve" : "deny";

  if (!clientId || !redirectUri) {
    return NextResponse.json(
      { error: "client_id and redirect_uri are required" },
      { status: 400 },
    );
  }

  try {
    const client = await getOAuthClientByClientId(clientId);
    if (!client || client.is_active !== 1) {
      return NextResponse.json({ error: "Invalid or inactive OAuth client" }, { status: 400 });
    }

    if (!validateRedirectUri(client, redirectUri)) {
      return NextResponse.json(
        { error: "redirect_uri does not match any registered callback URL" },
        { status: 400 },
      );
    }

    const callbackUrl = new URL(redirectUri);
    if (body.state) callbackUrl.searchParams.set("state", body.state);

    if (decision === "deny") {
      callbackUrl.searchParams.set("error", "access_denied");
      callbackUrl.searchParams.set("error_description", "The user denied the authorization request.");
      return NextResponse.json({ redirectUrl: callbackUrl.toString() });
    }

    const scopes = normalizeScopes(body.scope);
    const code = await createAuthorizationCode({
      clientId: client.client_id,
      userId: session.user.id,
      redirectUri,
      scope: scopes.join(" "),
      nonce: body.nonce?.trim() || null,
      codeChallenge: body.code_challenge?.trim() || null,
      codeChallengeMethod: body.code_challenge_method?.trim() || null,
    });

    callbackUrl.searchParams.set("code", code);
    return NextResponse.json({ redirectUrl: callbackUrl.toString() });
  } catch (err) {
    if (isMigrationMissingError(err)) {
      return NextResponse.json(
        { error: "OAuth provider tables are not migrated yet (run 0007_oauth_provider.sql)." },
        { status: 503 },
      );
    }
    console.error("[oauth/authorize] error:", err);
    return NextResponse.json({ error: "Failed to process authorization" }, { status: 500 });
  }
}
