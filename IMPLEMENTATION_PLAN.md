# UCSPyaySpace — Implementation Plan

## 1. Project Overview & Domain Architecture
**UCSPyaySpace** is a multi-tenant custom subdomain, visual portfolio builder, and student developer showcase platform built for University of Computer Studies, Pyay (UCSPyay) students, delivering VPN-free access across Myanmar networks via Cloudflare Edge + Gcore CDN.

### Production Domain Architecture
* **Public Landing & Student Console (`ROOT_DOMAIN`):** `https://ucspyay.space` (`/`, `/showcase`, `/dashboard/*`, `/p/*`, `/privacy`, `/terms`)
* **Wildcard Student Subdomains:** `https://<student>.ucspyay.space` (`*.ucspyay.space`)
* **Admin Command Center (`ADMIN_HOST`):** `https://admin.ucspyay.space`
* **Staging Domain:** `ponphaw.online` (swappable via `ROOT_DOMAIN` env var — never hardcoded)

## 2. Cloudflare Infrastructure (Wrangler CLI)
* **Deployment Tool:** `wrangler` CLI (`wrangler deploy`, `wrangler d1`, `wrangler kv`, `wrangler r2`, `wrangler secret`).
* **Monorepo Structure:**
  * `apps/edge-router`: Cloudflare Worker (TypeScript) — Wildcard zero-redirect reverse proxy, builder mode routing, status pages, async D1 analytics, and 6-hour origin health cron.
  * `apps/portal`: Next.js 15 App Router + TypeScript + Tailwind CSS v4 via `@opennextjs/cloudflare`.
* **Bindings:**
  * `DB`: Cloudflare D1 (`ucspyayspace-db`, `f67c066e-133c-4d7f-8051-5f538120773e`)
  * `UCSPYAYSPACE_KV`: Cloudflare KV (`daffae13fc734fe99787e1d52383e19c`)
  * `UCSPYAYSPACE_ASSETS`: Cloudflare R2 (`ucspyayspace-assets`) — student avatars, project images, showcase thumbnails, and PDF resumes.

## 3. Completed Phases (0–5)
* [x] **Phase 0:** Monorepo setup, `AGENTS.md`, `schema.sql`, wrangler configs.
* [x] **Phase 1:** `apps/edge-router` deployed with KV-first lookup (`3600s` TTL / `60s` negative cache), zero-redirect proxy, 503/403/404 pages, and async `ctx.waitUntil()` view analytics.
* [x] **Phase 2:** `apps/portal` Next.js + OpenNext + Auth.js v5 (Google OAuth) + host-based middleware routing (`ROOT_DOMAIN` vs `ADMIN_HOST`).
* [x] **Phase 3:** Public Landing (`/`) with interactive visualizer, marquee, FAQ, live availability checker (`no-store`), `/showcase` directory with pagination & Grid/List view, `/privacy`, `/terms`, and Swiss/Bauhaus geometric branding.
* [x] **Phase 4:** Student Console (`/dashboard/*`) with collapsible sidebar + mobile drawer, custom dropdowns (`CustomSelect`), custom confirm dialogs (`ConfirmDialog`), subdomain claim wizard, upgraded Insights/Analytics, and Settings.
* [x] **Phase 5:** Admin Command Center (`admin.ucspyay.space`), moderation kill-switch, reserved keywords manager, and 6-hour origin health cron.

## 4. Phase 6: Visual Portfolio Builder & Cloudflare R2 Storage
**Goal:** Give students without an existing portfolio a fast node-assisted visual editor to create, edit, and publish clean responsive portfolios directly on `<subdomain>.ucspyay.space`, backed by Cloudflare R2 Storage (`ucspyayspace-assets`).

* [ ] **6.1 Cloudflare R2 & D1 Migration:**
  * Run `npx wrangler r2 bucket create ucspyayspace-assets`.
  * Apply `migrations/0002_portfolio_builder_r2.sql` adding `subdomains.mode` (`'proxy' | 'builder'`), `portfolios` table, and `media_assets` table.
  * Bind `UCSPYAYSPACE_ASSETS` in `apps/portal/wrangler.toml`.
* [x] **6.2 R2 Upload & Asset Serving APIs:**
  * `POST /api/uploads` — Authenticated upload with MIME whitelist (`image/webp`, `image/jpeg`, `image/png`, `application/pdf`), max `2 MB` image / `5 MB` PDF, and `25 MB` per-student quota tracked in `media_assets`.
  * `GET /api/assets/[...key]` — Immutable edge-cached asset serving from R2.
  * `DELETE /api/uploads/[id]` — Owner-verified cleanup from both R2 and D1.
* [ ] **6.3 Visual Node-Assisted Builder (`/dashboard/builder`):**
  * Interactive node canvas (drag to reposition, connect edges from `Profile` to `Skills`, `Projects`, `Experience`, `Education`, `Contact`, toggle visibility, auto-layout).
  * Click-to-edit side drawer for content editing, tech stack tags, links, and R2 avatar/project-image/resume uploads.
  * Live preview toggle (`Minimal Dark`, `Bento Grid`, `Terminal` templates; Desktop / Mobile preview widths).
  * `GET / PUT /api/portfolio` — Persists `nodes_json`, `content_json`, `template`, and `is_published`, and syncs KV routing entry (`mode: 'builder'`).
* [ ] **6.4 Public Builder Portfolio Rendering (`/p/[subdomain]` + `edge-router`):**
  * Render clean, mobile-responsive public portfolio templates at `/p/[subdomain]` using the student's saved template and section order derived from the connected node graph.
  * Update `apps/edge-router` to route `mode === 'builder'` subdomains directly to `https://<ROOT_DOMAIN>/p/<subdomain>` with zero redirect and non-blocking view analytics.
  * Wire Dashboard sidebar navigation link for Builder.

## 5. Verification Checklist
1. **R2 Upload & Serving Test:** Upload avatar, project cover, and PDF resume; confirm `/api/assets/portfolios/...` returns `200` with proper `Content-Type` and quota updates.
2. **Builder Publish Test:** Connect nodes, edit sections, pick a template, publish to a claimed subdomain, and confirm `https://<student>.ucspyay.space` renders cleanly on desktop & mobile.
3. **Zero Regression on Proxy Mode:** Verify existing `mode = 'proxy'` subdomains (e.g., Vercel origins) continue proxying with zero redirect.
4. **Myanmar ISP Verification:** Test `ucspyay.space`, `<student>.ucspyay.space`, and `admin.ucspyay.space` without VPN.
