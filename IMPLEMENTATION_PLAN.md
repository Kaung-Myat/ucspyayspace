**UCSPyaySpace** အတွက် **Staging Domain (`ponphaw.online`)**၊ **Wrangler CLI Deployment**၊ **DeepAI Code** workflow နဲ့ **`skills` npm package (`npx skills`)** တို့ကို အတိအကျ ထည့်သွင်းပြင်ဆင်ထားတဲ့ **Updated Implementation Plan (`IMPLEMENTATION_PLAN.md`)** ပါ —

```markdown
# UCSPyaySpace — Implementation Plan

## 1. Project Overview & Domain Architecture
**UCSPyaySpace** is a multi-tenant custom subdomain and student developer showcase platform built for University of Computer Studies, Pyay (UCSPyay) students, delivering VPN-free access across Myanmar networks via Cloudflare Edge + Gcore Wildcard CDN.

### Environment & Domain Split (Staging -> Production Cutover)
* **Staging Environment (`ponphaw.online`):**
  * `https://ponphaw.online` — Public Landing Page, Live Subdomain Availability Checker, and Student Showcase (`/showcase`).
  * `https://ponphaw.online/dashboard` — Student Console (Google/GitHub OAuth login, Subdomain Claim Wizard, Traffic Insights, Site Settings).
  * `https://<student>.ponphaw.online` — Wildcard student subdomain reverse proxy (`*.ponphaw.online`).
* **Production Environment (Future Cutover to `ucspyayspace.online`):**
  * Swap `ROOT_DOMAIN` from `ponphaw.online` to `ucspyayspace.online` in `wrangler.toml` / Cloudflare secrets and update Gcore/Cloudflare routes.
* **Admin Command Center (`ucspyayspace.kaungmratthu.site`):**
  * `https://ucspyayspace.kaungmratthu.site` — Dedicated Admin Console (Platform metrics, subdomain moderation/suspension, origin health logs, reserved keywords).

---

## 2. AI-Assisted Development & Agent Skills Setup
* **Primary AI Coding Agent:** DeepAI Code (using `AGENTS.md` / `.agents/skills` conventions).
* **Agent Skills CLI (`https://www.npmjs.com/package/skills`):**
  * Manage and install standardized agent skills via `npx skills` into the workspace so DeepAI Code follows Cloudflare Workers, Next.js App Router, and Tailwind best practices consistently:
    ```bash
    # Initialize / search and add relevant skills using the skills CLI
    npx skills find cloudflare
    npx skills add <owner/repo> # e.g., Cloudflare Workers / D1 / Next.js skills
    npx skills list
    ```
  * Maintain project-specific architectural rules and Cloudflare bindings reference inside `AGENTS.md` at the repository root.

---

## 3. Tech Stack & Cloudflare Infrastructure (Wrangler CLI)
* **Deployment & CLI:** `wrangler` CLI (`wrangler deploy`, `wrangler d1`, `wrangler kv`, `wrangler r2`, `wrangler secret`).
* **Monorepo Structure:**
  * `apps/edge-router`: Cloudflare Worker (TypeScript, deployed via `wrangler deploy`) — Wildcard reverse proxy (`*.ponphaw.online/*`) & async analytics collector.
  * `apps/portal`: Next.js (App Router) + TypeScript + Tailwind CSS compiled with `@opennextjs/cloudflare` and deployed via `wrangler deploy`.
* **Database:** Cloudflare D1 (`ucspyayspace-db`, SQLite) — Users, subdomains, daily analytics, reserved keywords.
* **Edge Cache:** Cloudflare KV (`UCSPYAYSPACE_KV`) — 1ms `subdomain -> target_url` lookup cache.
* **Object Storage:** Cloudflare R2 (`ucspyayspace-assets`) — Student showcase portfolio preview thumbnails.
* **CDN / ISP Bypass Layer:** Gcore CDN (`*.ponphaw.online` & `ponphaw.online` with Free Let's Encrypt DNS-01 Wildcard SSL) fronting Cloudflare Workers for VPN-free Myanmar ISP connectivity.

---

## 4. Database Schema (`schema.sql` for Cloudflare D1)

```sql
-- Users table (Students & Admins)
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  github_username TEXT,
  role TEXT DEFAULT 'student', -- 'student' | 'admin'
  created_at INTEGER DEFAULT (unixepoch())
);

-- Claimed Subdomains
CREATE TABLE subdomains (
  id TEXT PRIMARY KEY,
  subdomain TEXT UNIQUE NOT NULL,        -- e.g., 'kaungmyatthu'
  target_url TEXT NOT NULL,              -- e.g., '[https://kaungmyatthu.vercel.app](https://kaungmyatthu.vercel.app)'
  user_id TEXT NOT NULL,
  title TEXT,                            -- Portfolio display title
  academic_year TEXT,                    -- '1st Year' .. 'Final Year' | 'Alumni'
  tech_stack TEXT,                       -- JSON array e.g., '["Flutter","Next.js"]'
  thumbnail_url TEXT,                    -- R2 public asset URL
  show_in_showcase INTEGER DEFAULT 1,    -- 1 = visible on /showcase, 0 = hidden
  status TEXT DEFAULT 'active',          -- 'active' | 'maintenance' | 'suspended'
  last_health_status INTEGER DEFAULT 200,
  last_checked_at INTEGER,
  total_views INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Daily Analytics Rollup (for Student Console Insights)
CREATE TABLE daily_analytics (
  id TEXT PRIMARY KEY,                   -- '{subdomain}:{YYYY-MM-DD}'
  subdomain TEXT NOT NULL,
  date TEXT NOT NULL,                    -- 'YYYY-MM-DD'
  views INTEGER DEFAULT 0,
  top_referrer TEXT,
  UNIQUE(subdomain, date)
);

-- Reserved Subdomain Keywords
CREATE TABLE reserved_keywords (
  keyword TEXT PRIMARY KEY,
  reason TEXT
);

CREATE INDEX idx_subdomains_name ON subdomains(subdomain);
CREATE INDEX idx_subdomains_user ON subdomains(user_id);
CREATE INDEX idx_analytics_sub_date ON daily_analytics(subdomain, date);

```

---

## 5. Phased Implementation Roadmap

### Phase 0: Workspace & Agent Skills Initialization

* [ ] Initialize monorepo (`ucspyayspace/apps/edge-router` & `ucspyayspace/apps/portal`) and install `wrangler` (`npm i -D wrangler`).
* [ ] Configure `AGENTS.md` and install Cloudflare/Next.js agent skills using `npx skills` (`https://www.npmjs.com/package/skills`) for DeepAI Code.

### Phase 1: Cloudflare Provisioning & Edge Reverse Proxy (`apps/edge-router`)

**Goal:** Deploy wildcard reverse proxy for `*.ponphaw.online` using `wrangler` and verify Gcore CDN SSL.

* [ ] **1.1 Provision Cloudflare Resources via Wrangler:**
```bash
npx wrangler d1 create ucspyayspace-db
npx wrangler kv namespace create UCSPYAYSPACE_KV
npx wrangler r2 bucket create ucspyayspace-assets
npx wrangler d1 execute ucspyayspace-db --remote --file=./schema.sql

```


* [ ] **1.2 Seed Reserved Keywords:** Insert `www`, `admin`, `api`, `portal`, `dashboard`, `ucspyay`, `canteen`, `mail` into `reserved_keywords`.
* [ ] **1.3 Build & Deploy `edge-router` Worker (`wrangler deploy`):**
* Extract `<subdomain>` from `Host` (`<subdomain>.ponphaw.online`).
* Check `UCSPYAYSPACE_KV` (`sub:<subdomain>`) first; on cache miss, query D1 `subdomains` and cache with 3600s TTL.
* Serve custom HTML maintenance (`status = 'maintenance'`) or suspended (`status = 'suspended'`) responses.
* Rewrite `Host` header to `<target-hostname>`, proxy request with `redirect: 'manual'`, and rewrite response `Location` headers back to `<subdomain>.ponphaw.online`.
* Asynchronously record views into `subdomains.total_views` and `daily_analytics` via `ctx.waitUntil()` (ignoring `/_next/*` and static assets).


* [ ] **1.4 Staging DNS & Gcore CDN (`ponphaw.online`):**
* Set Cloudflare DNS wildcard `AAAA * -> 100::` (Proxied) and attach Worker route `*.ponphaw.online/*`.
* Configure Gcore CDN resource for `*.ponphaw.online` with Free Let's Encrypt DNS-01 wildcard certificate.



### Phase 2: Portal Foundation & Host-Based Routing (`apps/portal`)

**Goal:** Build Next.js portal deployed via OpenNext + `wrangler deploy`, separating `ponphaw.online` and `ucspyayspace.kaungmratthu.site`.

* [ ] **2.1 Next.js + OpenNext Wrangler Setup:**
* Configure `wrangler.toml` with D1 (`DB`), KV (`UCSPYAYSPACE_KV`), and R2 (`ASSETS`) bindings.
* Set secrets via `npx wrangler secret put` (`AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`).


* [ ] **2.2 Host-Based Middleware Routing:**
* `Host === 'ucspyayspace.kaungmratthu.site'` -> rewrite internally to `/admin/*` and enforce `user.role === 'admin'`.
* `Host === 'ponphaw.online'` -> serve Public Landing (`/`, `/showcase`) and Student Console (`/dashboard/*`).


* [ ] **2.3 Auth.js (NextAuth) Integration:**
* Google OAuth sign-in + optional GitHub OAuth linking, persisting users into D1 `users` table (auto-assign `admin` role to your admin email).



### Phase 3: Public Landing & Student Showcase (`ponphaw.online`)

**Goal:** Build public discovery, live subdomain checker, and student portfolio gallery.

* [ ] **3.1 Landing Page (`/`):**
* Hero section with real-time **Live Subdomain Availability Checker** (`GET /api/subdomains/check?name=...` checking format, `reserved_keywords`, and D1 availability).
* 3-Step workflow guide, live platform stats counters, and FAQ section.


* [ ] **3.2 UCSPyay Student Showcase (`/showcase`):**
* Public directory grid for `show_in_showcase = 1` portfolios with search and filters by Student Name, Academic Year, and Tech Stack.



### Phase 4: Student Console & Insights (`ponphaw.online/dashboard`)

**Goal:** Enable students to claim subdomains, view traffic insights, and manage settings.

* [ ] **4.1 Subdomain Claim Wizard & Management APIs:**
* Enforce per-student quota (max 2–3 subdomains).
* Whitelist target origins (`*.vercel.app`, `*.netlify.app`, `*.github.io`, `*.pages.dev`) and run server-side `HEAD`/`GET` ping check before saving.
* Save to D1 and immediately update/purge `UCSPYAYSPACE_KV` so changes propagate in <1 second.


* [ ] **4.2 Student Console Insights Tab:**
* Total Views & 7-day / 30-day daily traffic trend chart from `daily_analytics`.
* Top Referrers list and Origin Health status (`200 OK` vs. `404/500` warning with manual "Re-check Origin" button).


* [ ] **4.3 Site Settings & R2 Thumbnail Upload:**
* Toggle `Active` vs. `Maintenance` mode, edit target URL, toggle Showcase visibility, edit Tech Stack tags, and upload preview screenshots to Cloudflare R2 (`ucspyayspace-assets`).



### Phase 5: Admin Command Center (`ucspyayspace.kaungmratthu.site`)

**Goal:** Full platform moderation, kill-switch control, and automated health checks.

* [ ] **5.1 Admin Dashboard Overview:**
* Platform KPIs: Total Students, Active Subdomains, Total Views, and Failing Origins alert list.


* [ ] **5.2 Moderation & Kill-Switch Controls:**
* Searchable table of all claimed subdomains with one-click **Suspend / Restore** toggle (updates D1 and purges KV cache immediately).
* CRUD UI for `reserved_keywords`.


* [ ] **5.3 Automated Origin Health Cron (`wrangler` Cron Trigger):**
* Scheduled Worker trigger (every 6 hours) to ping active student `target_url` endpoints and update `last_health_status` in D1.



---

## 6. Verification & Production Cutover Checklist

1. **Reverse Proxy & Asset Test:** Verify a Next.js portfolio (`/_next/static`, client routing, images) loads cleanly on `<test>.ponphaw.online` without URL redirection.
2. **Cache Invalidation Test:** Suspend or update a subdomain in Console and confirm `<test>.ponphaw.online` updates within 2 seconds.
3. **Myanmar ISP Verification:** Test `ponphaw.online`, `<test>.ponphaw.online`, and `ucspyayspace.kaungmratthu.site` on MPT, ATOM, Ooredoo, and local fiber Wi-Fi without VPN.
4. **Cutover to `ucspyayspace.online`:** Purchase `ucspyayspace.online`, set up Cloudflare DNS + Gcore Wildcard SSL, update `ROOT_DOMAIN="ucspyayspace.online"` via `wrangler.toml`, and redeploy both Workers.