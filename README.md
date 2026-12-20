<p align="center">
  <img src="apps/portal/public/logo.svg" alt="UCSPyaySpace Logo" width="64" height="64" />
</p>

<h1 align="center">UCSPyaySpace</h1>

<p align="center">
  Multi-tenant custom subdomain router, drag-and-drop <strong>Visual Portfolio Studio</strong>, and student developer showcase platform for University of Computer Studies, Pyay (UCSPyay) students — powered by Cloudflare Edge &amp; Gcore CDN.
</p>

<p align="center">
  <strong>Next.js 15 App Router</strong> · <strong>Cloudflare Workers, D1, KV &amp; R2</strong> · <strong>Tailwind CSS v4</strong> · <strong>Auth.js v5</strong> · <strong>TypeScript</strong>
</p>

## Highlights

- **Dual Subdomain Modes (`proxy` & `builder`)** — Map an existing Vercel, Netlify, GitHub Pages, or Cloudflare Pages site with zero-redirect reverse proxying, **or** build and publish a single-page portfolio directly inside UCSPyaySpace with zero external hosting required.
- **Visual Portfolio Studio** — Drag-and-drop block editor with 19 block types (Hero, Skills, Projects, Experience, Education, Certifications, Stats, Video Demo, FAQ, Social Links, Message Form, Image, Button, Heading, Paragraph, Status Pill, Divider, Spacer, Contact), Undo/Redo, font pairing, Dark/Light portfolio themes, sticky anchor navbar with mobile slide-over drawer, PDF print support, and SEO/OpenGraph preview.
- **Cloudflare R2 Media Storage** — Per-student asset storage (`ucspyayspace-assets`) for avatars, project covers, social share images, and PDF resumes with quota tracking.
- **VPN-Free Myanmar Delivery** — Wildcard routing fronted by Gcore CDN over Cloudflare Workers for fast access across local ISPs.
- **Built-In Edge Analytics & Moderation** — Non-blocking view counters, daily rollups, 6-hour origin health cron checks, reserved keyword management, and instant KV cache sync/invalidation.

## System Architecture

```mermaid
flowchart LR
    Visitor["Visitor / Recruiter"] --> CDN["Gcore Wildcard CDN"]
    CDN -->|"*.ROOT_DOMAIN"| Router["ucspyayspace-router<br/>(Cloudflare Worker)"]
    CDN -->|"ROOT_DOMAIN / ADMIN_HOST"| Portal["ucspyayspace-portal<br/>(Next.js 15 + OpenNext)"]

    Router -->|"1. KV Lookup (sub:name)"| KV[("Cloudflare KV<br/>UCSPYAYSPACE_KV")]
    Router -->|"2. Fallback / Analytics"| D1[("Cloudflare D1<br/>ucspyayspace-db")]
    Router -->|"mode = builder<br/>(Service Binding: PORTAL)"| Portal
    Router -->|"mode = proxy<br/>(Zero-Redirect HTTPS)"| Origin["External Host<br/>Vercel · Netlify · GitHub · Pages"]

    Portal --> D1
    Portal -->|"Sync / Purge"| KV
    Portal -->|"Avatars · Covers · PDF"| R2[("Cloudflare R2<br/>ucspyayspace-assets")]
```

### Apps Overview

| App | Path | Stack | Purpose |
| --- | --- | --- | --- |
| **Edge Router** | `apps/edge-router` | Cloudflare Worker (TypeScript) | Wildcard routing (`*.<ROOT_DOMAIN>`), KV-first lookup, `PORTAL` Service Binding for builder sites, zero-redirect proxy for external sites, status pages, async D1 analytics, 6-hour health cron |
| **Portal** | `apps/portal` | Next.js 15 (App Router), Tailwind v4, OpenNext, Auth.js v5 | Landing page with interactive `BuilderShowcase`, `/showcase`, Student Console (`/dashboard`), Visual Portfolio Studio (`/dashboard/builder`), public portfolio renderer (`/p/[subdomain]`), Admin Command Center (`/admin`), R2 asset API, legal pages |

## Request & Routing Flow

```mermaid
flowchart TD
    Req["Incoming GET to name.ROOT_DOMAIN"] --> Extract["Extract subdomain from Host header"]
    Extract --> Lookup{"KV hit for sub:name?"}
    Lookup -- "Yes" --> Status{"Check status"}
    Lookup -- "No" --> D1Read["Query D1: target_url, status, mode"]
    D1Read -- "Found" --> WarmKV["ctx.waitUntil: Warm KV (3600s TTL)"]
    WarmKV --> Status
    D1Read -- "Missing" --> NegCache["Negative cache (60s) & 404 Page"]

    Status -- "maintenance" --> Maint["503 Maintenance Page"]
    Status -- "suspended" --> Susp["403 Suspended Page"]
    Status -- "active" --> Mode{"mode?"}

    Mode -- "builder" --> SB["env.PORTAL.fetch('/p/name')<br/>Pass /_next/*, /api/assets/*, /api/portfolio/contact"]
    Mode -- "proxy" --> WL{"Whitelisted HTTPS origin?"}
    WL -- "No" --> NegCache
    WL -- "Yes" --> Proxy["Rewrite Host & Location headers<br/>redirect: 'manual'"]

    SB --> Analytics["ctx.waitUntil: Update D1 total_views & daily_analytics"]
    Proxy --> Analytics
```

> **Why Service Binding (`PORTAL`)?** Using Cloudflare's internal Service Binding from `ucspyayspace-router` to `ucspyayspace-portal` eliminates same-zone public `fetch()` roundtrips and prevents `504 Gateway time-out` errors on builder portfolios.

## Subdomain Claim & Publish Flow

```mermaid
sequenceDiagram
    actor Student
    participant UI as Portal UI (Subdomains / Builder)
    participant API as Portal API (/api/subdomains · /api/portfolio)
    participant D1 as Cloudflare D1
    participant KV as Cloudflare KV

    alt Use Portfolio Builder (No External URL)
        Student->>UI: Design blocks & click Publish (or Claim in /dashboard/subdomains)
        UI->>API: POST /api/subdomains { mode: "builder", subdomain }
        API->>D1: Insert subdomain (mode='builder', status='active', health=200)
        API->>KV: PUT sub:<name> { mode: "builder", status: "active" }
        API-->>UI: 200 OK (subdomain id)
        UI->>API: PUT /api/portfolio { subdomainId, graph, content, isPublished: true }
        API->>D1: Save portfolio & link subdomain_id
        API->>KV: Sync sub:<name>
    else Connect External Site (Vercel / Netlify / GitHub / Pages)
        Student->>UI: Enter subdomain + HTTPS Origin URL
        UI->>API: POST /api/subdomains { mode: "proxy", subdomain, targetUrl }
        API->>API: Validate origin whitelist & server-side HTTP ping
        API->>D1: Insert subdomain (mode='proxy', last_health_status)
        API->>KV: PUT sub:<name> { mode: "proxy", target_url, status: "active" }
    end
```

## Key Architectural Rules

- **Zero-redirect proxy:** `edge-router` rewrites outgoing `Host` to the target origin and uses `redirect: "manual"`, rewriting `Location` headers back to `<sub>.<ROOT_DOMAIN>`.
- **Origin whitelisting (`mode = "proxy"`):** HTTPS deployments only on `*.vercel.app`, `*.netlify.app`, `*.github.io`, and `*.pages.dev`.
- **Instant cache invalidation:** Creating, updating, publishing, suspending, or deleting a subdomain immediately syncs or purges `sub:<subdomain>` in KV.
- **No hardcoded domains:** `ROOT_DOMAIN` and `ADMIN_HOST` are always read from environment bindings at runtime.
- **Theme isolation:** The UCSPyaySpace Console uses a dark-only developer UI (`#09090b`, `#18181b`, `border-zinc-800`, cyan/emerald accents) with a sticky collapsible sidebar, while individual built portfolios support independent Dark/Light themes isolated via `.portfolio-theme-scope`.
- **Absolute OpenGraph URLs:** `/p/[subdomain]` converts relative R2 asset paths (`/api/assets/...`) into full absolute `<sub>.<ROOT_DOMAIN>/api/assets/...` HTTPS URLs for Telegram, Facebook, Discord, and X link previews.

## Project Structure

```text
ucspyayspace/
├── apps/
│   ├── edge-router/                 # Cloudflare Worker wildcard router + 6h health cron
│   │   ├── src/index.ts
│   │   └── wrangler.toml            # D1, KV, PORTAL service binding & cron trigger
│   └── portal/                      # Next.js 15 App Router portal (OpenNext Cloudflare)
│       ├── src/app/
│       │   ├── page.tsx             # Landing page + BuilderShowcase + SubdomainChecker
│       │   ├── showcase/            # Public student portfolio directory
│       │   ├── p/[subdomain]/       # Public builder portfolio renderer + OG metadata
│       │   ├── dashboard/           # Student Console (Overview, Subdomains, Builder, Insights, Settings)
│       │   ├── admin/               # Admin Command Center (Overview, Moderation, Keywords)
│       │   └── api/                 # Subdomains, portfolio, contact, R2 uploads/assets, admin, auth
│       ├── src/components/          # PortfolioBuilder, PortfolioRenderer, BuilderShowcase, UI shell
│       ├── src/lib/                 # D1/KV/R2 helpers, auth, env, portfolio schema & defaults
│       └── wrangler.toml            # D1, KV, R2 bindings & ROOT_DOMAIN / ADMIN_HOST vars
├── migrations/
│   ├── 0002_portfolio_builder_r2.sql
│   └── 0003_portfolio_messages.sql
├── schema.sql                       # Base Cloudflare D1 schema
├── AGENTS.md                        # Strict architectural & coding rules
└── IMPLEMENTATION_PLAN.md
```

## Database & Storage

| Resource | Binding / Name | Purpose |
| --- | --- | --- |
| **D1 Database** | `DB` (`ucspyayspace-db`) | `users`, `subdomains`, `portfolios`, `media_assets`, `daily_analytics`, `reserved_keywords`, `portfolio_messages` |
| **KV Namespace** | `UCSPYAYSPACE_KV` | Sub-millisecond edge lookup cache (`sub:<subdomain>`) |
| **R2 Bucket** | `UCSPYAYSPACE_ASSETS` (`ucspyayspace-assets`) | Student avatars, project covers, OG share covers, PDF resumes |
| **Service Binding** | `PORTAL` → `ucspyayspace-portal` | Internal edge-router → portal invocation for `mode = "builder"` sites |

## Setup & Deployment

### 1. Provision Cloudflare Resources

```bash
npx wrangler d1 create ucspyayspace-db
npx wrangler kv namespace create UCSPYAYSPACE_KV
npx wrangler r2 bucket create ucspyayspace-assets

# Apply base schema & migrations
npx wrangler d1 execute ucspyayspace-db --remote --file=./schema.sql
npx wrangler d1 execute ucspyayspace-db --remote --file=./migrations/0002_portfolio_builder_r2.sql
npx wrangler d1 execute ucspyayspace-db --remote --file=./migrations/0003_portfolio_messages.sql
```

Update the generated D1/KV IDs and `ROOT_DOMAIN` / `ADMIN_HOST` values in `apps/edge-router/wrangler.toml` and `apps/portal/wrangler.toml`.

### 2. Required Secrets (`apps/portal`)

```bash
cd apps/portal
npx wrangler secret put AUTH_SECRET          # openssl rand -base64 32
npx wrangler secret put ADMIN_EMAIL          # Admin Google account email
npx wrangler secret put AUTH_GOOGLE_ID       # Google OAuth 2.0 Client ID
npx wrangler secret put AUTH_GOOGLE_SECRET   # Google OAuth 2.0 Client Secret
npx wrangler secret put AUTH_GITHUB_ID       # (Optional) GitHub OAuth Client ID
npx wrangler secret put AUTH_GITHUB_SECRET   # (Optional) GitHub OAuth Client Secret
```

### 3. Local Development & Typechecking

```bash
# Portal
cd apps/portal
npm install
npm run typecheck   # tsc --noEmit
npm run dev         # next dev

# Edge Router
cd apps/edge-router
npm install
npm run check       # tsc --noEmit
npm run dev         # wrangler dev
```

### 4. Production Deployment

Deploy **both** workers when updating routing or service bindings:

```bash
cd apps/portal && npm run deploy
cd ../edge-router && npx wrangler deploy
```

## Routes

| Route | Description |
| --- | --- |
| `/` | Landing page, live subdomain availability checker, proxy visualizer, interactive `BuilderShowcase`, FAQ |
| `/showcase` | Public student portfolio directory with search, filters, sorting, grid/list toggle, and pagination |
| `/p/[subdomain]` | Public rendered portfolio for `mode = "builder"` sites with absolute OpenGraph metadata |
| `/dashboard` | Student Console overview with KPIs, 7-day trend, and top performing portfolio |
| `/dashboard/subdomains` | Dual-mode subdomain claim (`Use Portfolio Builder` vs `Connect External Site`) |
| `/dashboard/builder` | Drag-and-drop Visual Portfolio Studio with inline Claim & Publish modal |
| `/dashboard/insights` | Daily view charts, top referrers, and origin health metrics |
| `/dashboard/settings` | Maintenance toggle, origin URL, showcase visibility, thumbnail override, delete |
| `<ADMIN_HOST>` | Admin Command Center (`Overview`, `Moderation`, `Reserved Keywords`) |
| `/api/assets/[...key]` | Public R2 asset streaming with immutable caching |
| `/api/portfolio/contact` | Recruiter contact form submission (D1 storage with `mailto:` fallback) |
| `/privacy` · `/terms` | Legal policies |

## License

Built for the UCSPyay student developer community.
