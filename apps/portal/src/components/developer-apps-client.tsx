"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useConfirm } from "@/components/confirm-dialog";
import type { PublicOAuthClient } from "@/lib/oauth";

interface DeveloperAppsClientProps {
  initialClients: PublicOAuthClient[];
  issuer: string;
  migrationNeeded: boolean;
  upgradeMigrationNeeded?: boolean;
}

function formatLastUsed(unixSeconds: number | null): string {
  if (!unixSeconds) return "Never";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(unixSeconds * 1000));
  } catch {
    return "—";
  }
}

export function DeveloperAppsClient({
  initialClients,
  issuer,
  migrationNeeded,
  upgradeMigrationNeeded = false,
}: DeveloperAppsClientProps) {
  const confirm = useConfirm();
  const [clients, setClients] = useState<PublicOAuthClient[]>(initialClients);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<PublicOAuthClient | null>(null);
  const [secretReveal, setSecretReveal] = useState<{
    appName: string;
    clientId: string;
    clientSecret: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [snippetTab, setSnippetTab] = useState<
    "next" | "express" | "node" | "nextauth" | "fetch"
  >("next");
  const [selectedSnippetAppId, setSelectedSnippetAppId] = useState<string>(
    initialClients[0]?.id ?? "",
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [logoBusyId, setLogoBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [homepageUrl, setHomepageUrl] = useState("");
  const [redirectUrisText, setRedirectUrisText] = useState("");
  const [saving, setSaving] = useState(false);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  function openCreateModal() {
    setError(null);
    setEditing(null);
    setName("");
    setDescription("");
    setHomepageUrl("");
    setRedirectUrisText("");
    setShowCreate(true);
  }

  function openEditModal(client: PublicOAuthClient) {
    setError(null);
    setEditing(client);
    setName(client.name);
    setDescription(client.description ?? "");
    setHomepageUrl(client.homepage_url ?? "");
    setRedirectUrisText(client.redirect_uris.join("\n"));
    setShowCreate(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      if (editing) {
        const res = await fetch(`/api/developers/apps/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            description,
            homepageUrl,
            redirectUris: redirectUrisText,
          }),
        });
        const data = (await res.json()) as { client?: PublicOAuthClient; error?: string };
        if (!res.ok || !data.client) {
          setError(data.error ?? "Failed to update app.");
          setSaving(false);
          return;
        }
        setClients((prev) =>
          prev.map((c) =>
            c.id === editing.id
              ? { ...data.client!, logo_url: c.logo_url, usage: c.usage }
              : c,
          ),
        );
        setShowCreate(false);
      } else {
        const res = await fetch("/api/developers/apps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            description,
            homepageUrl,
            redirectUris: redirectUrisText,
          }),
        });
        const data = (await res.json()) as {
          client?: PublicOAuthClient;
          clientSecret?: string;
          error?: string;
        };
        if (!res.ok || !data.client || !data.clientSecret) {
          setError(data.error ?? "Failed to create app.");
          setSaving(false);
          return;
        }
        setClients((prev) => [data.client!, ...prev]);
        setShowCreate(false);
        setSecretReveal({
          appName: data.client.name,
          clientId: data.client.client_id,
          clientSecret: data.clientSecret,
        });
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(client: PublicOAuthClient, file: File) {
    setLogoBusyId(client.id);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/developers/apps/${client.id}/logo`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { logo_url?: string; error?: string };
      if (!res.ok || !data.logo_url) {
        setError(data.error ?? "Failed to upload logo.");
        return;
      }
      setClients((prev) =>
        prev.map((c) =>
          c.id === client.id ? { ...c, logo_url: data.logo_url! } : c,
        ),
      );
    } catch {
      setError("Network error while uploading logo.");
    } finally {
      setLogoBusyId(null);
    }
  }

  async function handleLogoRemove(client: PublicOAuthClient) {
    const ok = await confirm({
      title: "Remove App Logo",
      highlight: client.name,
      description:
        "Remove the uploaded logo? The consent screen will fall back to the app initial.",
      confirmLabel: "Remove Logo",
      cancelLabel: "Cancel",
      variant: "warning",
    });
    if (!ok) return;

    setLogoBusyId(client.id);
    setError(null);
    try {
      const res = await fetch(`/api/developers/apps/${client.id}/logo`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Failed to remove logo.");
        return;
      }
      setClients((prev) =>
        prev.map((c) => (c.id === client.id ? { ...c, logo_url: null } : c)),
      );
    } catch {
      setError("Network error while removing logo.");
    } finally {
      setLogoBusyId(null);
    }
  }

  async function handleRotateSecret(client: PublicOAuthClient) {
    const ok = await confirm({
      title: "Rotate Client Secret",
      highlight: client.name,
      description:
        "This immediately invalidates the current client secret. Any third-party app using the old secret will fail to exchange tokens until updated.",
      confirmLabel: "Rotate Secret",
      cancelLabel: "Cancel",
      variant: "warning",
    });
    if (!ok) return;

    setBusyId(client.id);
    setError(null);
    try {
      const res = await fetch(`/api/developers/apps/${client.id}`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        clientSecret?: string;
        clientSecretPrefix?: string;
        error?: string;
      };
      if (!res.ok || !data.clientSecret || !data.clientSecretPrefix) {
        setError(data.error ?? "Failed to rotate secret.");
        return;
      }
      setClients((prev) =>
        prev.map((c) =>
          c.id === client.id
            ? { ...c, client_secret_prefix: data.clientSecretPrefix! }
            : c,
        ),
      );
      setSecretReveal({
        appName: client.name,
        clientId: client.client_id,
        clientSecret: data.clientSecret,
      });
    } catch {
      setError("Network error while rotating secret.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(client: PublicOAuthClient) {
    const ok = await confirm({
      title: "Delete OAuth Application",
      highlight: client.client_id,
      description: `Permanently delete "${client.name}"? Users will no longer be able to sign in to it with UCSPyaySpace.`,
      confirmLabel: "Delete App",
      cancelLabel: "Cancel",
      variant: "danger",
    });
    if (!ok) return;

    setBusyId(client.id);
    setError(null);
    try {
      const res = await fetch(`/api/developers/apps/${client.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Failed to delete app.");
        return;
      }
      setClients((prev) => prev.filter((c) => c.id !== client.id));
    } catch {
      setError("Network error while deleting app.");
    } finally {
      setBusyId(null);
    }
  }

  const selectedSnippetApp =
    clients.find((c) => c.id === selectedSnippetAppId) ?? clients[0] ?? null;
  const snippetClientId = selectedSnippetApp
    ? `"${selectedSnippetApp.client_id}"`
    : "process.env.UCSPYAY_CLIENT_ID!";
  const snippetRedirectUri = selectedSnippetApp?.redirect_uris[0]
    ? `"${selectedSnippetApp.redirect_uris[0]}"`
    : "process.env.UCSPYAY_REDIRECT_URI!";

  const nextSdkSnippet = `// npm install ucspyayspace-oauth
// lib/ucspyay.ts
import { createNextAuthHandlers } from "ucspyayspace-oauth/next";

export const ucspyay = createNextAuthHandlers({
  issuer: "${issuer}",
  clientId: ${snippetClientId},
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: ${snippetRedirectUri},
  async onSuccess({ user }) {
    // Save user to your session / cookie here
    return Response.redirect(new URL("/dashboard", process.env.APP_URL!));
  },
});

// app/api/auth/login/route.ts
export const GET = ucspyay.login;

// app/api/auth/callback/route.ts
export const GET = ucspyay.callback;`;

  const expressSdkSnippet = `// npm install ucspyayspace-oauth
import express from "express";
import { createExpressAuth } from "ucspyayspace-oauth/express";

const app = express();
const ucspyay = createExpressAuth({
  issuer: "${issuer}",
  clientId: ${snippetClientId},
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: ${snippetRedirectUri},
  onSuccess({ user, res }) {
    // Save user in req.session or cookie
    res.redirect("/profile");
  },
});

app.get("/auth/login", ucspyay.login);
app.get("/auth/callback", ucspyay.callback);`;

  const nodeSdkSnippet = `// npm install ucspyayspace-oauth  (or: bun add ucspyayspace-oauth)
import { createUCSPyayAuth } from "ucspyayspace-oauth";

const auth = createUCSPyayAuth({
  issuer: "${issuer}",
  clientId: ${snippetClientId},
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: ${snippetRedirectUri},
});

// 1. Redirect user (auto-generates state, nonce & PKCE S256)
const { url, state, nonce, codeVerifier } = await auth.createAuthorizationUrl();

// 2. Verify callback, exchange code, verify RS256 id_token & fetch profile
const { user, tokens } = await auth.handleCallback({
  code,
  state: returnedState,
  expectedState: state,
  nonce,
  codeVerifier,
});`;

  const nextAuthSnippet = `// npm install ucspyayspace-oauth
import NextAuth from "next-auth";
import { UCSPyaySpaceProvider } from "ucspyayspace-oauth/nextauth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    UCSPyaySpaceProvider({
      issuer: "${issuer}",
      clientId: ${snippetClientId},
      clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
    }),
  ],
});`;

  const fetchSnippet = `// 1. Redirect user to authorize URL (zero packages)
const authUrl = new URL("${issuer}/oauth/authorize");
authUrl.searchParams.set("client_id", ${snippetClientId});
authUrl.searchParams.set("redirect_uri", ${snippetRedirectUri});
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("scope", "openid profile email");
authUrl.searchParams.set("state", randomState);

// 2. On callback, exchange code for tokens (server-side)
const tokenRes = await fetch("${issuer}/api/oauth/token", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: ${snippetRedirectUri},
    client_id: ${snippetClientId},
    client_secret: process.env.UCSPYAY_CLIENT_SECRET!,
  }),
});
const { access_token, refresh_token, id_token } = await tokenRes.json();

// 3. Fetch student profile
const user = await fetch("${issuer}/api/oauth/userinfo", {
  headers: { Authorization: \`Bearer \${access_token}\` },
}).then((r) => r.json());

// 4. Logout / revoke token (RFC 7009)
await fetch("${issuer}/api/oauth/revoke", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ token: refresh_token || access_token }),
});`;

  const activeSnippet =
    snippetTab === "next"
      ? nextSdkSnippet
      : snippetTab === "express"
        ? expressSdkSnippet
        : snippetTab === "node"
          ? nodeSdkSnippet
          : snippetTab === "nextauth"
            ? nextAuthSnippet
            : fetchSnippet;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">
            OAuth Applications
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Let third-party apps add{" "}
            <span className="font-medium text-zinc-200">
              Sign in with UCSPyaySpace
            </span>{" "}
            using standard OAuth 2.0 &amp; OpenID Connect (OIDC).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/docs/oauth"
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 hover:text-cyan-300"
          >
            <BookOpen className="h-3.5 w-3.5" />
            View Full Docs
          </Link>
          <button
            type="button"
            disabled={migrationNeeded}
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            New OAuth App
          </button>
        </div>
      </div>

      {migrationNeeded && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Database migration required</p>
            <p className="mt-1 text-amber-200/80">
              Run{" "}
              <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px]">
                migrations/0007_oauth_provider.sql
              </code>{" "}
              on your D1 database before registering OAuth apps.
            </p>
          </div>
        </div>
      )}

      {!migrationNeeded && upgradeMigrationNeeded && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">OAuth upgrade migration pending</p>
            <p className="mt-1 text-amber-200/80">
              Run{" "}
              <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px]">
                migrations/0008_oauth_upgrades.sql
              </code>{" "}
              on your D1 database to enable App Logo uploads, Usage Stats, and
              Refresh Tokens.
            </p>
          </div>
        </div>
      )}

      {error && !showCreate && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Discovery Endpoints */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Issuer", value: issuer },
          { label: "Authorize", value: `${issuer}/oauth/authorize` },
          { label: "Token", value: `${issuer}/api/oauth/token` },
          { label: "Revoke", value: `${issuer}/api/oauth/revoke` },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-zinc-800 bg-[#18181b] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                {item.label}
              </span>
              <button
                type="button"
                onClick={() => copyText(item.label, item.value)}
                className="text-zinc-500 transition hover:text-cyan-400"
                title={`Copy ${item.label}`}
              >
                {copiedKey === item.label ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p className="mt-1.5 truncate font-mono text-[11px] text-zinc-300">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* App List */}
      <div className="rounded-xl border border-zinc-800 bg-[#18181b]">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-medium text-zinc-100">
              Registered Apps ({clients.length})
            </h2>
          </div>
        </div>

        {clients.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-500">
              <KeyRound className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-zinc-200">
              No OAuth apps yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-zinc-500">
              Register a third-party app to generate a Client ID and Client
              Secret for student sign-in.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {clients.map((client) => {
              const initial = (client.name.trim().slice(0, 1) || "A").toUpperCase();
              const inputId = `logo-upload-${client.id}`;
              return (
                <div key={client.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      {/* App Logo + Upload / Remove */}
                      <div className="flex flex-col items-center gap-1.5">
                        {client.logo_url ? (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={client.logo_url}
                              alt={client.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-base font-bold text-cyan-300">
                            {initial}
                          </div>
                        )}
                        <input
                          id={inputId}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void handleLogoUpload(client, file);
                          }}
                        />
                        <div className="flex items-center gap-1">
                          <label
                            htmlFor={inputId}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300 transition hover:bg-zinc-800 hover:text-cyan-300 ${
                              logoBusyId === client.id
                                ? "pointer-events-none opacity-50"
                                : ""
                            }`}
                            title="Upload PNG, JPEG, or WebP logo (max 2MB)"
                          >
                            {logoBusyId === client.id ? (
                              <Loader2 className="h-2.5 w-2.5 animate-spin" />
                            ) : (
                              <ImagePlus className="h-2.5 w-2.5" />
                            )}
                            Logo
                          </label>
                          {client.logo_url && (
                            <button
                              type="button"
                              disabled={logoBusyId === client.id}
                              onClick={() => handleLogoRemove(client)}
                              className="rounded border border-zinc-800 bg-zinc-900 p-0.5 text-zinc-500 transition hover:text-red-400"
                              title="Remove logo"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-zinc-100">
                            {client.name}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              client.is_active
                                ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                : "border border-zinc-700 bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {client.is_active ? "Active" : "Disabled"}
                          </span>
                        </div>
                        {client.description && (
                          <p className="mt-1 text-xs text-zinc-400">
                            {client.description}
                          </p>
                        )}
                        {client.homepage_url && (
                          <a
                            href={client.homepage_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 transition hover:text-cyan-400"
                          >
                            {client.homepage_url}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === client.id}
                        onClick={() => openEditModal(client)}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-800"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === client.id}
                        onClick={() => handleRotateSecret(client)}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 transition hover:bg-amber-500/20"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Rotate Secret
                      </button>
                      <button
                        type="button"
                        disabled={busyId === client.id}
                        onClick={() => handleDelete(client)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-medium text-red-300 transition hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Usage Stats Row */}
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    <div className="rounded-lg border border-zinc-800/80 bg-[#09090b]/50 px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500">
                        <Activity className="h-3 w-3 text-cyan-400" />
                        Sign-ins
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">
                        {client.usage?.totalSignIns ?? 0}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800/80 bg-[#09090b]/50 px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500">
                        <Users className="h-3 w-3 text-emerald-400" />
                        Unique Users
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">
                        {client.usage?.uniqueUsers ?? 0}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800/80 bg-[#09090b]/50 px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500">
                        <Clock className="h-3 w-3 text-zinc-400" />
                        Last Used
                      </div>
                      <p className="mt-1 truncate font-mono text-xs font-medium text-zinc-200">
                        {formatLastUsed(client.usage?.lastUsedAt ?? null)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-zinc-800/90 bg-[#09090b]/70 px-3 py-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                          Client ID
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText(client.id, client.client_id)}
                          className="text-zinc-500 transition hover:text-cyan-400"
                        >
                          {copiedKey === client.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <p className="mt-1 font-mono text-xs text-cyan-300">
                        {client.client_id}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-800/90 bg-[#09090b]/70 px-3 py-2.5">
                      <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Client Secret (hashed in D1)
                      </span>
                      <p className="mt-1 font-mono text-xs text-zinc-400">
                        {client.client_secret_prefix}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Allowed Redirect URIs
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {client.redirect_uris.map((uri) => (
                        <span
                          key={uri}
                          className="rounded border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                        >
                          {uri}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Integration Snippet */}
      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-5 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-medium text-zinc-100">
                Third-party Integration
              </h2>
            </div>
            {clients.length > 0 && (
              <select
                value={selectedSnippetApp?.id ?? ""}
                onChange={(e) => setSelectedSnippetAppId(e.target.value)}
                aria-label="Select app for code snippet"
                className="rounded-md border border-zinc-700 bg-[#09090b] px-2 py-1 text-[11px] text-zinc-200 focus:border-cyan-400 focus:outline-none"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-800 bg-[#09090b] p-0.5 text-[11px]">
            {(
              [
                { id: "next", label: "Next.js" },
                { id: "express", label: "Express" },
                { id: "node", label: "Node / Bun" },
                { id: "nextauth", label: "NextAuth" },
                { id: "fetch", label: "Plain fetch" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSnippetTab(tab.id)}
                className={`rounded px-2.5 py-1 transition ${
                  snippetTab === tab.id
                    ? "bg-zinc-800 text-cyan-300"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative p-4">
          {snippetTab !== "fetch" && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-[11px]">
              <code className="font-mono text-emerald-300">
                npm install ucspyayspace-oauth
              </code>
              <button
                type="button"
                onClick={() =>
                  copyText("sdk-install", "npm install ucspyayspace-oauth")
                }
                className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800"
              >
                {copiedKey === "sdk-install" ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => copyText("snippet", activeSnippet)}
              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-medium text-zinc-300 transition hover:bg-zinc-800"
            >
              {copiedKey === "snippet" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
            <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#09090b] p-4 pr-20 font-mono text-[11px] leading-relaxed text-zinc-300">
              <code>{activeSnippet}</code>
            </pre>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setShowCreate(false)}
          />
          <form
            onSubmit={handleSave}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
              <h2 className="text-sm font-semibold text-zinc-100">
                {editing ? "Edit OAuth App" : "Register OAuth App"}
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {error && (
                <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Application Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Campus Portal"
                  className="mt-1.5 w-full rounded-md border border-zinc-700 bg-[#09090b] px-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description shown on the sign-in screen"
                  className="mt-1.5 w-full rounded-md border border-zinc-700 bg-[#09090b] px-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Homepage URL
                </label>
                <input
                  type="url"
                  value={homepageUrl}
                  onChange={(e) => setHomepageUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="mt-1.5 w-full rounded-md border border-zinc-700 bg-[#09090b] px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Allowed Redirect URIs * (one per line)
                </label>
                <textarea
                  required
                  rows={3}
                  value={redirectUrisText}
                  onChange={(e) => setRedirectUrisText(e.target.value)}
                  placeholder="Enter exact HTTPS callback URLs (or http://localhost for local dev)"
                  className="mt-1.5 w-full rounded-md border border-zinc-700 bg-[#09090b] px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-400 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Must use <code className="font-mono">https://</code> (or{" "}
                  <code className="font-mono">http://localhost</code> for local dev).
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-zinc-800 bg-[#09090b]/60 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-300 disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editing ? "Save Changes" : "Create App"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* One-time Secret Reveal Modal */}
      {secretReveal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-amber-500/30 bg-[#18181b] shadow-2xl">
            <div className="border-b border-zinc-800 px-5 py-4">
              <h2 className="text-sm font-semibold text-zinc-100">
                Save your Client Secret now
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                For security,{" "}
                <span className="font-medium text-zinc-200">
                  {secretReveal.appName}
                </span>
                &apos;s secret is only shown once.
              </p>
            </div>

            <div className="space-y-3 p-5">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                  Client ID
                </p>
                <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2">
                  <code className="truncate font-mono text-xs text-cyan-300">
                    {secretReveal.clientId}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText("reveal-id", secretReveal.clientId)}
                    className="shrink-0 text-zinc-400 hover:text-cyan-300"
                  >
                    {copiedKey === "reveal-id" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                  Client Secret
                </p>
                <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-amber-500/30 bg-[#09090b] px-3 py-2">
                  <code className="truncate font-mono text-xs text-amber-300">
                    {secretReveal.clientSecret}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      copyText("reveal-secret", secretReveal.clientSecret)
                    }
                    className="shrink-0 text-amber-400 hover:text-amber-300"
                  >
                    {copiedKey === "reveal-secret" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-zinc-800 bg-[#09090b]/60 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setSecretReveal(null)}
                className="rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-300"
              >
                I&apos;ve copied it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
