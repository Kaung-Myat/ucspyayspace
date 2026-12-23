"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";

interface OAuthConsentClientProps {
  rootDomain: string;
  app: {
    client_id: string;
    name: string;
    description: string | null;
    homepage_url: string | null;
    logo_url?: string | null;
  };
  user: {
    name: string | null;
    email: string;
    avatar_url: string | null;
    student_email: string | null;
  };
  requestParams: {
    redirect_uri: string;
    scope: string;
    scopes: string[];
    state: string;
    nonce: string;
    code_challenge: string;
    code_challenge_method: string;
  };
  callbackHost: string;
}

const SCOPE_META: Record<
  string,
  { label: string; desc: string; icon: typeof User }
> = {
  openid: {
    label: "Account identity",
    desc: "Verify your unique UCSPyaySpace account ID",
    icon: ShieldCheck,
  },
  profile: {
    label: "Public profile",
    desc: "Your display name, avatar, role, and subdomain handle",
    icon: User,
  },
  email: {
    label: "Email address",
    desc: "Your account email and student mailbox address",
    icon: Mail,
  },
};

export function OAuthConsentClient({
  rootDomain,
  app,
  user,
  requestParams,
  callbackHost,
}: OAuthConsentClientProps) {
  const [submitting, setSubmitting] = useState<"approve" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const appInitial = (app.name.trim().slice(0, 1) || "A").toUpperCase();
  const displayName = user.name || user.email.split("@")[0] || "Student";
  const displayEmail = user.student_email || user.email;

  async function handleDecision(decision: "approve" | "deny") {
    setError(null);
    setSubmitting(decision);
    try {
      const res = await fetch("/api/oauth/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          client_id: app.client_id,
          redirect_uri: requestParams.redirect_uri,
          scope: requestParams.scope,
          state: requestParams.state || undefined,
          nonce: requestParams.nonce || undefined,
          code_challenge: requestParams.code_challenge || undefined,
          code_challenge_method: requestParams.code_challenge_method || undefined,
        }),
      });
      const data = (await res.json()) as {
        redirectUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.redirectUrl) {
        setError(data.error ?? "Unable to complete authorization.");
        setSubmitting(null);
        return;
      }
      window.location.href = data.redirectUrl;
    } catch {
      setError("Network error while contacting server.");
      setSubmitting(null);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#09090b] px-4 py-12 text-zinc-100">
      {/* Subtle radial top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_50%_60%_at_50%_0%,rgba(34,211,238,0.08),transparent)]"
      />

      <div className="relative z-10 w-full max-w-[440px]">
        {/* Connected App Handshake (GitHub OAuth style) */}
        <div className="flex items-center justify-center gap-3">
          {app.logo_url ? (
            <div
              className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 shadow-lg shadow-black/40"
              title={app.name}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={app.logo_url}
                alt={app.name}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 text-lg font-bold text-cyan-300 shadow-lg shadow-black/40"
              title={app.name}
            >
              {appInitial}
            </div>
          )}

          <div className="flex items-center gap-1.5 text-zinc-600">
            <span className="h-1 w-1 rounded-full bg-zinc-600" />
            <span className="h-1 w-1 rounded-full bg-zinc-600" />
            <div className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            </div>
            <span className="h-1 w-1 rounded-full bg-zinc-600" />
            <span className="h-1 w-1 rounded-full bg-zinc-600" />
          </div>

          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-[#18181b] shadow-lg shadow-black/40"
            title={`UCSPyaySpace (${rootDomain})`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="UCSPyaySpace"
              width={28}
              height={28}
              className="h-7 w-7 rounded-md"
            />
          </div>
        </div>

        {/* Centered Title */}
        <div className="mt-5 text-center">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Authorize{" "}
            <span className="text-cyan-400">{app.name}</span>
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            wants to access your <span className="text-zinc-200">UCSPyaySpace</span> account
          </p>
        </div>

        {/* Main Card */}
        <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-800 bg-[#18181b]/95 shadow-2xl shadow-black/60 backdrop-blur-sm">
          {/* Signed-in Account Row */}
          <div className="flex items-center gap-3 border-b border-zinc-800/90 bg-[#09090b]/40 px-5 py-3.5">
            {user.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar_url}
                alt={displayName}
                className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-zinc-700"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-xs font-semibold text-cyan-300 ring-1 ring-cyan-500/30">
                {displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-zinc-100">
                {displayName}
              </p>
              <p className="truncate font-mono text-[11px] text-zinc-400">
                {displayEmail}
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              Signed in
            </span>
          </div>

          <div className="space-y-4 p-5">
            {/* Optional App Description / Homepage */}
            {(app.description || app.homepage_url) && (
              <div className="rounded-lg border border-zinc-800/80 bg-[#09090b]/50 px-3.5 py-2.5">
                {app.description && (
                  <p className="text-xs leading-relaxed text-zinc-300">
                    {app.description}
                  </p>
                )}
                {app.homepage_url && (
                  <a
                    href={app.homepage_url}
                    target="_blank"
                    rel="noreferrer"
                    className={`${
                      app.description ? "mt-1.5 " : ""
                    }inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 transition hover:text-cyan-400`}
                  >
                    <Globe className="h-3 w-3" />
                    {app.homepage_url}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
            )}

            {/* Requested Permissions */}
            <div>
              <p className="text-[11px] font-medium text-zinc-400">
                This will allow <span className="text-zinc-200">{app.name}</span> to:
              </p>
              <div className="mt-2.5 divide-y divide-zinc-800/80 overflow-hidden rounded-xl border border-zinc-800/90 bg-[#09090b]/45">
                {requestParams.scopes.map((scope) => {
                  const meta = SCOPE_META[scope];
                  if (!meta) return null;
                  const Icon = meta.icon;
                  return (
                    <div
                      key={scope}
                      className="flex items-start gap-3 px-3.5 py-3"
                    >
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-cyan-400">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-medium text-zinc-100">
                            {meta.label}
                          </p>
                          <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                            {scope}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                          {meta.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => handleDecision("deny")}
                className="inline-flex items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting === "deny" ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cancelling
                  </span>
                ) : (
                  "Cancel"
                )}
              </button>
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => handleDecision("approve")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting === "approve" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Authorize {app.name}
              </button>
            </div>
          </div>

          {/* Redirect Notice Footer inside card */}
          <div className="flex items-center justify-center gap-1.5 border-t border-zinc-800/90 bg-[#09090b]/60 px-5 py-3 text-[11px] text-zinc-500">
            <Lock className="h-3 w-3 shrink-0 text-zinc-500" />
            <span className="truncate">
              Authorizing will redirect to{" "}
              <span className="font-mono text-zinc-300">{callbackHost}</span>
            </span>
          </div>
        </div>

        {/* Bottom Trust Links (GitHub / Google style) */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-zinc-500">
          <span className="font-mono text-zinc-600">{rootDomain}</span>
          <Link href="/privacy" className="transition hover:text-zinc-300">
            Privacy
          </Link>
          <Link href="/terms" className="transition hover:text-zinc-300">
            Terms
          </Link>
          <Link href="/docs/oauth" className="transition hover:text-zinc-300">
            OAuth Docs
          </Link>
        </div>
      </div>
    </div>
  );
}
