"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  KeyRound,
  Lock,
  ShieldCheck,
  Terminal,
} from "lucide-react";

interface OAuthDocsClientProps {
  issuer: string;
  rootDomain: string;
}

type ExampleTab = "next" | "express" | "node" | "nextauth" | "fetch" | "curl";

const SECTIONS = [
  { id: "quickstart", label: "Quick Start" },
  { id: "endpoints", label: "Endpoints" },
  { id: "flow", label: "OAuth Flow" },
  { id: "scopes", label: "Scopes & Claims" },
  { id: "examples", label: "Code Examples" },
  { id: "errors", label: "Errors & Security" },
] as const;

export function OAuthDocsClient({ issuer, rootDomain }: OAuthDocsClientProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exampleTab, setExampleTab] = useState<ExampleTab>("next");

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard failures
    }
  }

  const endpoints = [
    {
      name: "Issuer",
      method: "URL",
      url: issuer,
      desc: "Canonical OIDC issuer identifier",
    },
    {
      name: "Discovery",
      method: "GET",
      url: `${issuer}/.well-known/openid-configuration`,
      desc: "OpenID Connect metadata document",
    },
    {
      name: "JWKS",
      method: "GET",
      url: `${issuer}/.well-known/jwks.json`,
      desc: "Public RS256 keys to verify id_token signatures",
    },
    {
      name: "Authorize",
      method: "GET",
      url: `${issuer}/oauth/authorize`,
      desc: "Browser redirect URL for student login & consent",
    },
    {
      name: "Token",
      method: "POST",
      url: `${issuer}/api/oauth/token`,
      desc: "Exchange authorization code for access_token & id_token",
    },
    {
      name: "UserInfo",
      method: "GET",
      url: `${issuer}/api/oauth/userinfo`,
      desc: "Return student profile claims using Bearer token",
    },
  ];

  const userInfoSample = `{
  "sub": "8d4c1f2e-9b7a-4c3d-a1e2-0f1a2b3c4d5e",
  "email": "student@gmail.com",
  "email_verified": true,
  "student_email": "alice@${rootDomain}",
  "name": "Alice",
  "picture": "https://lh3.googleusercontent.com/...",
  "preferred_username": "alice",
  "role": "student",
  "subdomain": "alice"
}`;

  const nextSdkSnippet = `// npm install ucspyayspace-oauth
// lib/ucspyay.ts
import { createNextAuthHandlers } from "ucspyayspace-oauth/next";

export const ucspyay = createNextAuthHandlers({
  issuer: "${issuer}",
  clientId: process.env.UCSPYAY_CLIENT_ID!,
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: process.env.UCSPYAY_REDIRECT_URI!,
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
  clientId: process.env.UCSPYAY_CLIENT_ID!,
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: "http://localhost:3000/auth/callback",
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
  clientId: process.env.UCSPYAY_CLIENT_ID!,
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: "http://localhost:3000/callback",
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

  const nextAuthSnippet = `// auth.ts (NextAuth v5 / Auth.js)
import NextAuth from "next-auth";
import { UCSPyaySpaceProvider } from "ucspyayspace-oauth/nextauth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    UCSPyaySpaceProvider({
      issuer: "${issuer}",
      clientId: process.env.UCSPYAY_CLIENT_ID!,
      clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
    }),
  ],
});`;

  const fetchSnippet = `// 1. Redirect user to UCSPyaySpace authorize page (no package needed)
const state = crypto.randomUUID(); // store in HttpOnly cookie
const authUrl = new URL("${issuer}/oauth/authorize");
authUrl.searchParams.set("client_id", process.env.UCSPYAY_CLIENT_ID!);
authUrl.searchParams.set("redirect_uri", process.env.UCSPYAY_REDIRECT_URI!);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("scope", "openid profile email");
authUrl.searchParams.set("state", state);

// 2. Inside your callback route, verify state, then exchange code (server-side)
const tokenRes = await fetch("${issuer}/api/oauth/token", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: process.env.UCSPYAY_REDIRECT_URI!,
    client_id: process.env.UCSPYAY_CLIENT_ID!,
    client_secret: process.env.UCSPYAY_CLIENT_SECRET!,
  }),
});
const { access_token, id_token } = await tokenRes.json();

// 3. Fetch the verified student profile
const userRes = await fetch("${issuer}/api/oauth/userinfo", {
  headers: { Authorization: \`Bearer \${access_token}\` },
});
const user = await userRes.json();`;

  const curlSnippet = `# Exchange authorization code for tokens
curl -X POST "${issuer}/api/oauth/token" \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d "grant_type=authorization_code" \\
  -d "code=ucsc_YOUR_CODE" \\
  -d "redirect_uri=http://localhost:4000/callback" \\
  -d "client_id=ucs_YOUR_CLIENT_ID" \\
  -d "client_secret=ucss_YOUR_CLIENT_SECRET"

# Fetch student profile
curl "${issuer}/api/oauth/userinfo" \\
  -H "Authorization: Bearer ucsa_YOUR_ACCESS_TOKEN"`;

  const snippetContent =
    exampleTab === "next"
      ? nextSdkSnippet
      : exampleTab === "express"
        ? expressSdkSnippet
        : exampleTab === "node"
          ? nodeSdkSnippet
          : exampleTab === "nextauth"
            ? nextAuthSnippet
            : exampleTab === "fetch"
              ? fetchSnippet
              : curlSnippet;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#09090b]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100 transition hover:text-cyan-300"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.svg"
                alt="UCSPyaySpace"
                width={26}
                height={26}
                className="h-6.5 w-6.5 rounded-md ring-1 ring-zinc-800"
              />
              <span>UCSPyaySpace</span>
            </Link>
            <span className="text-zinc-700">/</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-cyan-400">
              <BookOpen className="h-3.5 w-3.5" />
              docs/oauth
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-zinc-800 sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <Link
              href="/dashboard/developers"
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-cyan-300"
            >
              Register App
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-10 px-5 py-10">
        {/* Sticky Section Nav (Desktop) */}
        <aside className="hidden w-48 shrink-0 lg:block">
          <div className="sticky top-20 space-y-1">
            <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              On this page
            </p>
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="block rounded-md px-2.5 py-1.5 text-xs text-zinc-400 transition hover:bg-[#18181b] hover:text-zinc-100"
              >
                {s.label}
              </a>
            ))}
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 space-y-12">
          {/* Hero */}
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              OAuth 2.0 • OpenID Connect • RS256 • PKCE
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
              Sign in with UCSPyaySpace
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-zinc-400">
              Integrate standard OAuth 2.0 / OIDC authentication in minutes using
              the zero-dependency{" "}
              <code className="rounded bg-zinc-800/80 px-1.5 py-0.5 font-mono text-xs text-emerald-300">
                ucspyayspace-oauth
              </code>{" "}
              SDK for Next.js, Express.js, Node.js, Bun, and NextAuth — or call
              the raw HTTP endpoints from any language.
            </p>
          </div>

          {/* 1. Quick Start */}
          <section id="quickstart" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-zinc-100">Quick Start</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Register OAuth App",
                  desc: "Open Developers in the Student Console and click New OAuth App.",
                  icon: KeyRound,
                },
                {
                  step: "02",
                  title: "Set Redirect URI",
                  desc: "Add your exact callback URL (e.g. https://example.com/callback or http://localhost:4000/callback).",
                  icon: Lock,
                },
                {
                  step: "03",
                  title: "Copy Credentials",
                  desc: "Save your Client ID (ucs_...) and one-time Client Secret (ucss_...) in environment variables.",
                  icon: Terminal,
                },
              ].map(({ step, title, desc, icon: Icon }) => (
                <div
                  key={step}
                  className="rounded-xl border border-zinc-800 bg-[#18181b] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-cyan-400">
                      {step}
                    </span>
                    <Icon className="h-4 w-4 text-zinc-500" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-zinc-100">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Endpoints */}
          <section id="endpoints" className="scroll-mt-20 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                OIDC Endpoints &amp; Discovery
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                All endpoints support CORS for discovery/userinfo/token calls and
                use <code className="font-mono text-zinc-300">RS256</code> signed ID tokens.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]">
              <div className="divide-y divide-zinc-800">
                {endpoints.map((ep) => (
                  <div
                    key={ep.name}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                          {ep.method}
                        </span>
                        <span className="text-xs font-medium text-zinc-100">
                          {ep.name}
                        </span>
                        <span className="hidden text-[11px] text-zinc-500 sm:inline">
                          — {ep.desc}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-mono text-[11px] text-zinc-300">
                        {ep.url}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copy(ep.name, ep.url)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:bg-zinc-800"
                    >
                      {copiedKey === ep.name ? (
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
                ))}
              </div>
            </div>
          </section>

          {/* 3. Authorization Flow */}
          <section id="flow" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-zinc-100">
              Authorization Code Flow
            </h2>
            <ol className="space-y-3 rounded-xl border border-zinc-800 bg-[#18181b] p-5 text-xs leading-relaxed text-zinc-300">
              <li className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 font-mono text-[10px] font-semibold text-cyan-300">
                  1
                </span>
                <span>
                  Redirect the user&apos;s browser to{" "}
                  <code className="font-mono text-cyan-300">/oauth/authorize</code>{" "}
                  with <code className="font-mono">client_id</code>,{" "}
                  <code className="font-mono">redirect_uri</code>,{" "}
                  <code className="font-mono">response_type=code</code>,{" "}
                  <code className="font-mono">scope</code>, and a random{" "}
                  <code className="font-mono">state</code>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 font-mono text-[10px] font-semibold text-cyan-300">
                  2
                </span>
                <span>
                  The student signs in (if needed) and approves access on the
                  consent screen. UCSPyaySpace redirects back to your{" "}
                  <code className="font-mono">redirect_uri</code> with{" "}
                  <code className="font-mono">?code=ucsc_...&amp;state=...</code>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 font-mono text-[10px] font-semibold text-cyan-300">
                  3
                </span>
                <span>
                  Your backend verifies <code className="font-mono">state</code>,
                  then sends <code className="font-mono">POST /api/oauth/token</code>{" "}
                  with the single-use code (expires in <strong>5 minutes</strong>)
                  and your <code className="font-mono">client_secret</code> (or
                  PKCE <code className="font-mono">code_verifier</code>).
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 font-mono text-[10px] font-semibold text-cyan-300">
                  4
                </span>
                <span>
                  Use the returned <code className="font-mono">access_token</code>{" "}
                  (valid for <strong>1 hour</strong>) to call{" "}
                  <code className="font-mono">GET /api/oauth/userinfo</code>, or
                  verify the <code className="font-mono">id_token</code> against{" "}
                  <code className="font-mono">/.well-known/jwks.json</code>.
                </span>
              </li>
            </ol>
          </section>

          {/* 4. Scopes & Claims */}
          <section id="scopes" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-zinc-100">
              Scopes &amp; Returned Claims
            </h2>
            <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#18181b]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 bg-[#09090b]/60 text-[11px] uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-4 py-2.5">Scope</th>
                    <th className="px-4 py-2.5">Claims Included</th>
                    <th className="px-4 py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800 text-zinc-300">
                  <tr>
                    <td className="px-4 py-3 font-mono text-cyan-300">openid</td>
                    <td className="px-4 py-3 font-mono">sub</td>
                    <td className="px-4 py-3 text-zinc-400">
                      Unique stable user ID; also issues an RS256 <code className="font-mono">id_token</code>.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-cyan-300">email</td>
                    <td className="px-4 py-3 font-mono">
                      email, email_verified, student_email
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      <code className="font-mono">student_email</code> is included when the user has an approved subdomain.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-cyan-300">profile</td>
                    <td className="px-4 py-3 font-mono">
                      name, picture, preferred_username, role, subdomain
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      Role is <code className="font-mono">student</code> or <code className="font-mono">admin</code>.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]">
              <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5">
                <span className="font-mono text-[11px] text-zinc-400">
                  Example /api/oauth/userinfo response
                </span>
                <button
                  type="button"
                  onClick={() => copy("userinfo", userInfoSample)}
                  className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800"
                >
                  {copiedKey === "userinfo" ? (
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
              <pre className="overflow-x-auto bg-[#09090b] p-4 font-mono text-[11px] leading-relaxed text-zinc-300">
                <code>{userInfoSample}</code>
              </pre>
            </div>
          </section>

          {/* 5. Code Examples */}
          <section id="examples" className="scroll-mt-20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-cyan-400" />
                <h2 className="text-lg font-semibold text-zinc-100">
                  Code Examples
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-800 bg-[#18181b] p-0.5 text-[11px]">
                {(
                  [
                    { id: "next", label: "Next.js" },
                    { id: "express", label: "Express.js" },
                    { id: "node", label: "Node / Bun" },
                    { id: "nextauth", label: "NextAuth" },
                    { id: "fetch", label: "Plain fetch" },
                    { id: "curl", label: "cURL" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setExampleTab(tab.id)}
                    className={`rounded px-2.5 py-1 transition ${
                      exampleTab === tab.id
                        ? "bg-zinc-800 text-cyan-300"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {exampleTab !== "fetch" && exampleTab !== "curl" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#18181b] px-4 py-2.5 text-xs">
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-emerald-300">
                    npm install ucspyayspace-oauth
                  </span>
                  <span className="hidden text-zinc-600 sm:inline">|</span>
                  <span className="hidden text-zinc-400 sm:inline">
                    bun add ucspyayspace-oauth
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copy("docs-sdk-install", "npm install ucspyayspace-oauth")
                  }
                  className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[10px] text-zinc-300 hover:bg-zinc-800"
                >
                  {copiedKey === "docs-sdk-install" ? (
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

            <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-[#09090b]">
              <button
                type="button"
                onClick={() => copy(`example-${exampleTab}`, snippetContent)}
                className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[10px] font-medium text-zinc-300 transition hover:bg-zinc-800"
              >
                {copiedKey === `example-${exampleTab}` ? (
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
              <pre className="overflow-x-auto p-5 pr-24 font-mono text-[11px] leading-relaxed text-zinc-300">
                <code>{snippetContent}</code>
              </pre>
            </div>
          </section>

          {/* 6. Errors & Security */}
          <section id="errors" className="scroll-mt-20 space-y-4">
            <h2 className="text-lg font-semibold text-zinc-100">
              Error Codes &amp; Security Checklist
            </h2>

            <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#18181b]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 bg-[#09090b]/60 text-[11px] uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-4 py-2.5">Error</th>
                    <th className="px-4 py-2.5">Meaning &amp; Fix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800 text-zinc-300">
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-amber-300">
                      access_denied
                    </td>
                    <td className="px-4 py-2.5 text-zinc-400">
                      The user clicked Cancel on the consent screen.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-amber-300">
                      invalid_client
                    </td>
                    <td className="px-4 py-2.5 text-zinc-400">
                      Wrong <code className="font-mono">client_id</code> or <code className="font-mono">client_secret</code>, or app is disabled.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-amber-300">
                      invalid_grant
                    </td>
                    <td className="px-4 py-2.5 text-zinc-400">
                      Authorization code expired (&gt;5 min), already used, mismatched <code className="font-mono">redirect_uri</code>, or invalid PKCE verifier.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-amber-300">
                      invalid_token
                    </td>
                    <td className="px-4 py-2.5 text-zinc-400">
                      Missing, malformed, or expired Bearer access token (&gt;1 hour).
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-[#18181b] p-5 text-xs leading-relaxed text-zinc-400">
              <p className="font-semibold text-zinc-200">Security reminders</p>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4">
                <li>
                  Never expose <code className="font-mono text-zinc-300">client_secret</code> in frontend JavaScript or commit it to GitHub — store it in environment variables.
                </li>
                <li>
                  Always verify the returned <code className="font-mono text-zinc-300">state</code> parameter in your callback route to prevent CSRF attacks.
                </li>
                <li>
                  Redirect URIs must match character-for-character and use <code className="font-mono text-zinc-300">https://</code> (except <code className="font-mono text-zinc-300">http://localhost</code> for local testing).
                </li>
                <li>
                  For SPAs or mobile apps that cannot keep a secret, use PKCE (<code className="font-mono text-zinc-300">S256</code>) and omit <code className="font-mono text-zinc-300">client_secret</code>.
                </li>
              </ul>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
