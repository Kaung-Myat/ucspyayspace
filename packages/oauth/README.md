# `ucspyayspace-oauth`

Zero-dependency **OAuth 2.0 & OpenID Connect (OIDC)** SDK for **Sign in with UCSPyaySpace**.
Built on Web Standard APIs (`fetch`, `crypto.subtle`) — works out of the box on **Node.js 18+**, **Bun**, **Next.js**, **Express.js**, and **Cloudflare Workers**.

## Features
- Automatic **PKCE (`S256`)**, `state`, and `nonce` generation
- Built-in **RS256 `id_token` verification** via cached `/.well-known/jwks.json`
- Full TypeScript types (`UCSPyayUser`, `UCSPyayTokenResponse`, `UCSPyayAuthConfig`)
- Ready-to-use adapters: `ucspyayspace-oauth/next`, `ucspyayspace-oauth/express`, `ucspyayspace-oauth/nextauth`

## Install
```bash
npm install ucspyayspace-oauth
# or
bun add ucspyayspace-oauth
```

## 1. NextAuth v5 / Auth.js (1 line)
```ts
import NextAuth from "next-auth";
import { UCSPyaySpaceProvider } from "ucspyayspace-oauth/nextauth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    UCSPyaySpaceProvider({
      clientId: process.env.UCSPYAY_CLIENT_ID!,
      clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
    }),
  ],
});
```

## 2. Next.js App Router (Without NextAuth)
```ts
// lib/ucspyay.ts
import { createNextAuthHandlers } from "ucspyayspace-oauth/next";

export const ucspyay = createNextAuthHandlers({
  clientId: process.env.UCSPYAY_CLIENT_ID!,
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: process.env.UCSPYAY_REDIRECT_URI!,
  async onSuccess({ user }) {
    // Save user to your session/cookie here
    return Response.redirect(new URL("/dashboard", process.env.APP_URL!));
  },
});

// app/api/auth/login/route.ts
export const GET = ucspyay.login;

// app/api/auth/callback/route.ts
export const GET = ucspyay.callback;
```

## 3. Express.js
```ts
import express from "express";
import { createExpressAuth } from "ucspyayspace-oauth/express";

const app = express();
const ucspyay = createExpressAuth({
  clientId: process.env.UCSPYAY_CLIENT_ID!,
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: "http://localhost:3000/auth/callback",
  onSuccess({ user, res }) {
    // Save user in req.session / cookie
    res.redirect("/profile");
  },
});

app.get("/auth/login", ucspyay.login);
app.get("/auth/callback", ucspyay.callback);
```

## 4. Core SDK (Node.js / Bun / Hono / Workers)
```ts
import { createUCSPyayAuth } from "ucspyayspace-oauth";

const auth = createUCSPyayAuth({
  clientId: process.env.UCSPYAY_CLIENT_ID!,
  clientSecret: process.env.UCSPYAY_CLIENT_SECRET!,
  redirectUri: "http://localhost:3000/callback",
});

// 1. Redirect user
const { url, state, nonce, codeVerifier } = await auth.createAuthorizationUrl();

// 2. Verify callback, exchange code, verify RS256 id_token, fetch profile
const { user, tokens } = await auth.handleCallback({
  code,
  state,
  expectedState: state,
  nonce,
  codeVerifier,
});
```

## Publishing (Maintainers)
```bash
cd packages/oauth
npm run build
npm publish --access public
```
