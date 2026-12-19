<p align="center">
  <img src="apps/portal/public/logo.svg" alt="UCSPyaySpace Logo" width="64" height="64" />
</p>

<h1 align="center">UCSPyaySpace</h1>

<p align="center">
  Multi-tenant custom subdomain and student developer showcase platform for University of Computer Studies, Pyay (UCSPyay) students — powered by Cloudflare Edge and Gcore CDN.
</p>

---

## Architecture

| App | Path | Stack | Purpose |
| --- | --- | --- | --- |
| **Edge Router** | `apps/edge-router` | Cloudflare Worker (TypeScript) | Wildcard reverse proxy (`*.<ROOT_DOMAIN>`), KV-first lookup, maintenance/suspended pages, async D1 view analytics, 6-hour origin health cron |
| **Portal** | `apps/portal` | Next.js 15 (App Router) + Tailwind v4 + OpenNext + Auth.js v5 | Public landing, `/showcase` directory, Student Console (`/dashboard`), Admin Command Center (`/admin`), `/privacy`, `/terms` |

### Key Design Rules
- **Zero-redirect proxy:** `edge-router` rewrites outgoing `Host` to the target origin and uses `redirect: "manual"`, rewriting `Location` response headers back to `<sub>.<ROOT_DOMAIN>`.
- **Origin whitelisting:** HTTPS deployments only on `*.vercel.app`, `*.netlify.app`, `*.github.io`, and `*.pages.dev`.
- **Instant cache invalidation:** Creating, updating, suspending, or deleting a subdomain in `apps/portal` immediately syncs or purges `sub:<subdomain>` in Cloudflare KV.
- **No hardcoded domains:** `ROOT_DOMAIN` and `ADMIN_HOST` are read from environment bindings at runtime.
- **No R2 bucket required:** Optional `thumbnail_url` defaults to automated live-site previews (`s0.wp.com/mshots`) with a clean built-in browser-frame fallback card.

## Project Structure

```text
ucspyayspace/
├── apps/
│   ├── edge-router/   # Cloudflare Worker wildcard proxy + cron health checks
│   └── portal/        # Next.js App Router portal (deployed via @opennextjs/cloudflare)
├── schema.sql         # Cloudflare D1 schema (users, subdomains, daily_analytics, reserved_keywords)
├── AGENTS.md          # Architectural & coding rules
└── IMPLEMENTATION_PLAN.md
```

## Setup & Local Development

### 1. Cloudflare Resources

Provision D1 and KV, then apply `schema.sql`:

```bash
npx wrangler d1 create ucspyayspace-db
npx wrangler kv namespace create UCSPYAYSPACE_KV
npx wrangler d1 execute ucspyayspace-db --remote --file=./schema.sql
```

Update the database and KV IDs in `apps/edge-router/wrangler.toml` and `apps/portal/wrangler.toml`, along with `ROOT_DOMAIN` and `ADMIN_HOST`.

### 2. Edge Router (`apps/edge-router`)

```bash
cd apps/edge-router
npm install
npm run check     # tsc --noEmit
npm run dev       # local wrangler dev
npm run deploy    # wrangler deploy
```

### 3. Portal (`apps/portal`)

Copy `.dev.vars.example` to `.dev.vars` for local development, then run:

```bash
cd apps/portal
npm install
npm run typecheck # tsc --noEmit
npm run dev       # next dev
npm run preview   # opennextjs-cloudflare build && preview
npm run deploy    # opennextjs-cloudflare build && deploy
```

### Required Secrets (`apps/portal`)

Set these via `npx wrangler secret put <NAME>`:

- `AUTH_SECRET` — Random session secret (`openssl rand -base64 32`)
- `ADMIN_EMAIL` — Email address automatically granted `admin` role on sign-in
- `AUTH_GOOGLE_ID` — Google OAuth 2.0 Client ID
- `AUTH_GOOGLE_SECRET` — Google OAuth 2.0 Client Secret
- `AUTH_GITHUB_ID` *(optional)* — GitHub OAuth Client ID
- `AUTH_GITHUB_SECRET` *(optional)* — GitHub OAuth Client Secret

## Routes

- `/` — Landing page, live subdomain availability checker, interactive proxy visualizer
- `/showcase` — Public student portfolio directory with search, filters, sorting, grid/list toggle, and pagination
- `/dashboard` — Student Console (`Overview`, `Subdomains`, `Insights`, `Settings`)
- `ADMIN_HOST` — Admin Command Center (`Overview`, `Moderation`, `Reserved Keywords`)
- `/privacy` — Privacy Policy
- `/terms` — Terms of Service

## License

Built for the UCSPyay student developer community.
