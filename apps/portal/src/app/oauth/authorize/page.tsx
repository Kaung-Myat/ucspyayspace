import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRootDomain } from "@/lib/env";
import {
  createAuthorizationCode,
  getOAuthClientByClientId,
  hasSufficientConsent,
  isMigrationMissingError,
  normalizeScopes,
  validateRedirectUri,
} from "@/lib/oauth";
import { OAuthConsentClient } from "@/components/oauth-consent-client";

export const dynamic = "force-dynamic";

interface AuthorizePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string {
  const val = params[key];
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

function ErrorCard({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 text-zinc-100">
      <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#18181b] p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-zinc-100">{title}</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{message}</p>
            <Link
              href="/dashboard"
              className="mt-4 inline-block text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function OAuthAuthorizePage({ searchParams }: AuthorizePageProps) {
  const params = await searchParams;
  const clientId = getParam(params, "client_id").trim();
  const redirectUri = getParam(params, "redirect_uri").trim();
  const responseType = (getParam(params, "response_type") || "code").trim();
  const rawScope = getParam(params, "scope");
  const state = getParam(params, "state");
  const nonce = getParam(params, "nonce");
  const prompt = getParam(params, "prompt").trim().toLowerCase();
  const codeChallenge = getParam(params, "code_challenge");
  const codeChallengeMethod = getParam(params, "code_challenge_method");

  if (!clientId || !redirectUri) {
    return (
      <ErrorCard
        title="Invalid authorization request"
        message="Missing required client_id or redirect_uri query parameter."
      />
    );
  }

  if (responseType !== "code") {
    return (
      <ErrorCard
        title="Unsupported response type"
        message="Only response_type=code (Authorization Code Flow) is currently supported."
      />
    );
  }

  const session = await auth();
  if (!session?.user?.id) {
    const qs = new URLSearchParams();
    qs.set("client_id", clientId);
    qs.set("redirect_uri", redirectUri);
    qs.set("response_type", responseType);
    if (rawScope) qs.set("scope", rawScope);
    if (state) qs.set("state", state);
    if (nonce) qs.set("nonce", nonce);
    if (prompt) qs.set("prompt", prompt);
    if (codeChallenge) qs.set("code_challenge", codeChallenge);
    if (codeChallengeMethod) qs.set("code_challenge_method", codeChallengeMethod);

    redirect(`/signin?callbackUrl=${encodeURIComponent(`/oauth/authorize?${qs.toString()}`)}`);
  }

  let client;
  try {
    client = await getOAuthClientByClientId(clientId);
  } catch (err) {
    if (isMigrationMissingError(err)) {
      return (
        <ErrorCard
          title="OAuth provider not initialized"
          message="Please apply migration 0007_oauth_provider.sql to your D1 database first."
        />
      );
    }
    throw err;
  }

  if (!client || client.is_active !== 1) {
    return (
      <ErrorCard
        title="Unknown application"
        message="The requesting OAuth client_id is not registered or has been disabled."
      />
    );
  }

  if (!validateRedirectUri(client, redirectUri)) {
    return (
      <ErrorCard
        title="Invalid redirect URI"
        message="The requested redirect_uri does not exactly match any callback URL registered for this application."
      />
    );
  }

  const scopes = normalizeScopes(rawScope);

  // Remember Consent: skip consent screen if user already granted these scopes
  if (prompt !== "consent") {
    const alreadyConsented = await hasSufficientConsent(
      session.user.id,
      client.client_id,
      scopes,
    );
    if (alreadyConsented) {
      const code = await createAuthorizationCode({
        clientId: client.client_id,
        userId: session.user.id,
        redirectUri,
        scope: scopes.join(" "),
        nonce: nonce || null,
        codeChallenge: codeChallenge || null,
        codeChallengeMethod: codeChallengeMethod || null,
      });
      const callbackUrl = new URL(redirectUri);
      callbackUrl.searchParams.set("code", code);
      if (state) callbackUrl.searchParams.set("state", state);
      redirect(callbackUrl.toString());
    }
  }

  const rootDomain = await getRootDomain();

  let studentEmail: string | null = null;
  try {
    const db = await getDb();
    const subRow = await db
      .prepare(
        "SELECT subdomain FROM subdomains WHERE user_id = ? AND status = 'approved' ORDER BY created_at ASC LIMIT 1",
      )
      .bind(session.user.id)
      .first<{ subdomain: string }>();
    if (subRow?.subdomain) {
      studentEmail = `${subRow.subdomain}@${rootDomain}`;
    }
  } catch {
    studentEmail = null;
  }

  let callbackHost = redirectUri;
  try {
    callbackHost = new URL(redirectUri).host;
  } catch {
    // fallback to full string
  }

  return (
    <OAuthConsentClient
      rootDomain={rootDomain}
      app={{
        client_id: client.client_id,
        name: client.name,
        description: client.description,
        homepage_url: client.homepage_url,
        logo_url: client.logo_url ?? null,
      }}
      user={{
        name: session.user.name ?? null,
        email: session.user.email ?? "",
        avatar_url: session.user.avatarUrl ?? session.user.image ?? null,
        student_email: studentEmail,
      }}
      requestParams={{
        redirect_uri: redirectUri,
        scope: scopes.join(" "),
        scopes,
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: codeChallengeMethod,
      }}
      callbackHost={callbackHost}
    />
  );
}
