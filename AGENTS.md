# AGENTS.md — UCSPyaySpace Architecture & Coding Rules

## 1. Project Context
**UCSPyaySpace** is a multi-tenant custom subdomain and student portfolio showcase platform for University of Computer Studies, Pyay (UCSPyay) students, built on Cloudflare Edge infrastructure and fronted by Gcore Wildcard CDN for VPN-free access in Myanmar.

## 2. Domain & Environment Architecture
- **Staging Public Landing & Student Console:** `https://ponphaw.online` (`/`, `/showcase`, `/dashboard/*`)
- **Staging Wildcard Student Subdomains:** `https://<student>.ponphaw.online`
- **Production Cutover Domain (via `ROOT_DOMAIN` env var):** `ucspyayspace.online`
- **Dedicated Admin Command Center:** `https://ucspyayspace.kaungmratthu.site`
- **Rule:** Never hardcode `ponphaw.online` or `ucspyayspace.online` in application logic; always read `ROOT_DOMAIN` from environment bindings.

## 3. Monorepo & Cloudflare Stack (Wrangler CLI)
- Deployment tool: `wrangler` CLI (`wrangler deploy`, `wrangler d1`, `wrangler kv`, `wrangler secret`).
- `apps/edge-router`: Cloudflare Worker (TypeScript) handling `*.<ROOT_DOMAIN>/*` zero-redirect reverse proxying, KV caching, maintenance/suspended pages, and async D1 view analytics.
- `apps/portal`: Next.js (App Router, TypeScript, Tailwind CSS) compiled via `@opennextjs/cloudflare` and deployed with `wrangler deploy`.
- **Cloudflare Bindings (Shared across apps):**
  - `DB`: D1 Database (`ucspyayspace-db`)
  - `UCSPYAYSPACE_KV`: KV Namespace (`sub:<subdomain>` -> target origin URL)
- **Portfolio Thumbnails:** No R2 bucket is used. Store optional `thumbnail_url` in D1 (defaulting to automated live-site preview screenshots via `https://s0.wp.com/mshots/v1/<encoded_target_url>?w=800` or user-provided HTTPS image URLs).

## 4. Strict Engineering & Security Rules
1. **Zero-Redirect Proxy:** `edge-router` must proxy requests to the student's target origin with `Host` rewritten to the target hostname and `redirect: 'manual'`, rewriting any `Location` redirect headers back to `<subdomain>.<ROOT_DOMAIN>`.
2. **Cache Invalidation:** Whenever a subdomain is created, updated, set to maintenance, or suspended in `apps/portal`, immediately update or delete `sub:<subdomain>` in `UCSPYAYSPACE_KV`.
3. **Origin Whitelisting:** Only allow target URLs matching `*.vercel.app`, `*.netlify.app`, `*.github.io`, or `*.pages.dev` over HTTPS, verified with a server-side HTTP check before saving.
4. **Host-Based Routing in Portal:** Middleware must inspect the `Host` header:
   - `ucspyayspace.kaungmratthu.site` -> route to `/admin/*` and enforce `role === 'admin'`.
   - `<ROOT_DOMAIN>` -> serve Landing (`/`, `/showcase`) and Student Console (`/dashboard/*`).
5. **Non-Blocking Analytics:** Increment `total_views` and upsert `daily_analytics` inside `ctx.waitUntil()` in `edge-router` so proxy latency is never impacted. Ignore `/_next/*` and static file extensions.
## 5. UI/UX & Design System Guidelines
- **Aesthetic:** Clean, high-contrast dark developer platform aesthetic (inspired by Vercel, Linear, and Raycast) using deep zinc/slate backgrounds (`#09090b`, `#18181b`), subtle 1px borders (`border-zinc-800`), crisp typography, and electric cyan/emerald accents.
- **Components:** Use clean status pills, monospace font (`font-mono`) for subdomains/URLs/analytics numbers, responsive sidebar navigation for Student Console & Admin Command Center, and clear empty/loading states.