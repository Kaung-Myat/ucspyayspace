# AGENTS.md — UCSPyaySpace Architecture & Coding Rules

## 1. Project Context
**UCSPyaySpace** is a multi-tenant custom subdomain, built-in portfolio builder, and student portfolio showcase platform for University of Computer Studies, Pyay (UCSPyay) students, built on Cloudflare Edge infrastructure and fronted by Gcore CDN for VPN-free access in Myanmar.

## 2. Domain & Environment Architecture
- **Staging Domain (via `ROOT_DOMAIN`):** `ponphaw.online`
- **Production Public Landing & Student Console (`ROOT_DOMAIN`):** `https://ucspyay.space` (`/`, `/showcase`, `/dashboard/*`, `/p/*`)
- **Production Wildcard Student Subdomains:** `https://<student>.ucspyay.space`
- **Dedicated Admin Command Center (`ADMIN_HOST`):** `https://admin.ucspyay.space`
- **Rule:** Never hardcode `ponphaw.online`, `ucspyayspace.online`, or `ucspyay.space` in application logic; always read `ROOT_DOMAIN` and `ADMIN_HOST` from environment bindings.

## 3. Monorepo & Cloudflare Stack (Wrangler CLI)
- Deployment tool: `wrangler` CLI (`wrangler deploy`, `wrangler d1`, `wrangler kv`, `wrangler r2`, `wrangler secret`).
- `apps/edge-router`: Cloudflare Worker (TypeScript) handling `*.<ROOT_DOMAIN>/*` zero-redirect reverse proxying, KV caching, maintenance/suspended pages, and async D1 view analytics.
- `apps/portal`: Next.js (App Router, TypeScript, Tailwind CSS) compiled via `@opennextjs/cloudflare` and deployed with `wrangler deploy`.
- **Cloudflare Bindings (Shared across apps):**
  - `DB`: D1 Database (`ucspyayspace-db`)
  - `UCSPYAYSPACE_KV`: KV Namespace (`sub:<subdomain>` -> routing entry JSON)
  - `UCSPYAYSPACE_ASSETS`: R2 Bucket (`ucspyayspace-assets`) for portfolio avatars, project images, showcase thumbnails, and PDF resumes.
- **Portfolio Thumbnails:** Prefer uploaded R2 asset URLs (`/api/assets/<key>`); fallback to `https://s0.wp.com/mshots/v1/<encoded_target_url>?w=800` with dark browser-frame `onError` fallback (`ShowcasePreviewImage`).

## 4. Strict Engineering & Security Rules
1. **Zero-Redirect Proxy:** `edge-router` must proxy requests to the student's target origin with `Host` rewritten to the target hostname and `redirect: 'manual'`, rewriting any `Location` redirect headers back to `<subdomain>.<ROOT_DOMAIN>`.
2. **Cache Invalidation:** Whenever a subdomain is created, updated, set to maintenance, suspended, or switched between `proxy`/`builder` mode in `apps/portal`, immediately update or delete `sub:<subdomain>` in `UCSPYAYSPACE_KV`.
3. **Origin Whitelisting:** For `mode = 'proxy'`, only allow target URLs matching `*.vercel.app`, `*.netlify.app`, `*.github.io`, or `*.pages.dev` over HTTPS, verified with a server-side HTTP check before saving.
4. **R2 Upload Guardrails:** Enforce Auth.js session check, MIME whitelist (`image/webp`, `image/jpeg`, `image/png`, `application/pdf`), max `2 MB` per image, max `5 MB` per PDF, and `25 MB` total quota per student tracked in D1 `media_assets`. Delete superseded R2 objects on replace/delete.
5. **Host-Based Routing in Portal:** Middleware must inspect the `Host` header:
   - `ADMIN_HOST` -> route to `/admin/*` and enforce `role === 'admin'`.
   - `<ROOT_DOMAIN>` -> serve Landing (`/`, `/showcase`), Student Console (`/dashboard/*`), and published builder portfolios (`/p/*`).
6. **Non-Blocking Analytics:** Increment `total_views` and upsert `daily_analytics` inside `ctx.waitUntil()` in `edge-router` so proxy latency is never impacted. Ignore `/_next/*` and static file extensions.

## 5. UI/UX & Design System Guidelines
- **Aesthetic:** Clean, high-contrast dark developer platform aesthetic (inspired by Vercel, Linear, and Raycast) using deep zinc/slate backgrounds (`#09090b`, `#18181b`), subtle 1px borders (`border-zinc-800`), crisp typography, and electric cyan/emerald accents.
- **Components:** Use custom UI controls (`ConfirmDialog`, `CustomSelect`, `CollapsibleSidebarShell`) instead of browser defaults, monospace font (`font-mono`) for subdomains/URLs/analytics numbers, Bauhaus/Swiss minimalist geometric branding, and clear empty/loading states.
