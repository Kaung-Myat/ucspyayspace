/**
 * UCSPyaySpace Edge Router
 * ------------------------
 * Wildcard reverse proxy for `*.<ROOT_DOMAIN>/*` plus async D1 view analytics.
 *
 * Implements AGENTS.md §4 strict rules:
 *   1. Zero-redirect proxy — `Host` rewritten to target origin, `redirect: 'manual'`,
 *      `Location` response headers rewritten back to `<sub>.<ROOT_DOMAIN>`.
 *   2. Cache invalidation is portal-owned; here we only *read* `sub:<sub>` from KV.
 *   3. Origin whitelisting is portal-owned; the cache only ever stores
 *      whitelisted origins (`*.vercel.app`, `*.netlify.app`, `*.github.io`,
 *      `*.pages.dev`), but we re-validate defensively on every cache miss.
 *   5. Non-blocking analytics — `total_views` + `daily_analytics` upserts run
 *      inside `ctx.waitUntil()` so proxy latency is never impacted.
 *
 * Reads `ROOT_DOMAIN` from env (never hardcoded) per AGENTS.md §2.
 */

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

/** Cache TTL for KV lookups (seconds). Spec: 3600s. */
const KV_CACHE_TTL_SECONDS = 3600;

/** Path prefixes that must never count as views (Next.js internal chunks). */
const IGNORED_PATH_PREFIXES: readonly string[] = ["/_next/"];

/** Static file extensions that must never count as views. */
const STATIC_EXTENSIONS: ReadonlySet<string> = new Set([
  ".js",
  ".mjs",
  ".css",
  ".map",
  ".json",
  ".txt",
  ".xml",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
  ".ico",
  ".avif",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".mp4",
  ".webm",
  ".mp3",
  ".wav",
  ".pdf",
]);

/** Whitelisted target origins (AGENTS.md §4 rule 3). */
const ALLOWED_ORIGIN_SUFFIXES: readonly string[] = [
  ".vercel.app",
  ".netlify.app",
  ".github.io",
  ".pages.dev",
];

/** Subdomain shape: lowercase alphanumerics + hyphens, must start/end alphanumeric. */
const SUBDOMAIN_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Headers that must not be forwarded to the upstream origin. */
const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

interface SubdomainRecord {
  /** https://... target origin (ignored when mode === 'builder'). */
  target_url: string;
  /** "active" | "maintenance" | "suspended". */
  status: string;
  /** "proxy" | "builder". */
  mode?: string;
}

type RouterEnv = Env & {
  /** Service binding to ucspyayspace-portal for builder portfolios. */
  PORTAL?: Fetcher;
};

// -----------------------------------------------------------------------------
// Logging helpers (structured JSON for Workers Logs)
// -----------------------------------------------------------------------------

function logInfo(message: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ level: "info", message, ...fields }));
}

function logError(message: string, err: unknown, fields: Record<string, unknown> = {}): void {
  console.error(
    JSON.stringify({
      level: "error",
      message,
      error: err instanceof Error ? err.message : String(err),
      ...fields,
    }),
  );
}

// -----------------------------------------------------------------------------
// Subdomain extraction
// -----------------------------------------------------------------------------

/**
 * Extract the subdomain from the request `Host` header relative to
 * `ROOT_DOMAIN`. Returns `null` for direct apex hits, malformed hosts, or
 * hosts outside the wildcard. The edge router only serves `<sub>.<ROOT>` —
 * apex traffic is handled by `apps/portal`.
 */
function extractSubdomain(hostHeader: string | null, rootDomain: string): string | null {
  if (!hostHeader) return null;
  const root = rootDomain.toLowerCase();

  // Reject anything that is not a plain DNS authority: no `user@host`, no
  // IPv6 literals, no path/query, no non-ASCII. Only `a-z0-9.-` plus an
  // optional `:port` is accepted, which we then strip explicitly rather than
  // via `split(":")` (that breaks on IPv6 literals and userinfo).
  const authority = hostHeader.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::[0-9]{1,5})?$/.test(authority)) return null;
  const colonIdx = authority.indexOf(":");
  const hostNoPort = colonIdx === -1 ? authority : authority.slice(0, colonIdx);

  // Must be strictly a subdomain of ROOT_DOMAIN (apex is portal-owned).
  if (!hostNoPort.endsWith(`.${root}`)) return null;
  const sub = hostNoPort.slice(0, hostNoPort.length - root.length - 1);
  if (!sub || !SUBDOMAIN_PATTERN.test(sub)) return null;
  return sub;
}

// -----------------------------------------------------------------------------
// KV cache layer
// -----------------------------------------------------------------------------

function cacheKey(subdomain: string): string {
  return `sub:${subdomain}`;
}

/**
 * Negative-cache sentinel. Stored with a short TTL so a scanner hammering
 * random subdomains can't burn D1 reads, while newly-claimed subdomains still
 * go live within a minute (portal also deletes the key on claim).
 */
const NEGATIVE_CACHE_TTL_SECONDS = 60;
const NEGATIVE_CACHE_VALUE = JSON.stringify({ __notfound: true });

interface CacheLookup {
  /** Resolved record, or null when nothing was found anywhere. */
  record: SubdomainRecord | null;
  /** True when the value came from KV (cache HIT). */
  cacheHit: boolean;
}

/**
 * Fire-and-forget KV write. Never throws: `KV.put` can throw *synchronously*
 * (e.g. binding missing / invalid key), and calling it inline inside
 * `ctx.waitUntil(...)` would surface that as an unhandled rejection in the
 * request path.
 */
function warmCache(env: Env, ctx: ExecutionContext, subdomain: string, value: string, ttl: number): void {
  ctx.waitUntil(
    (async () => {
      try {
        await env.UCSPYAYSPACE_KV.put(cacheKey(subdomain), value, { expirationTtl: ttl });
      } catch (err) {
        logError("kv_warm_failed", err, { subdomain });
      }
    })(),
  );
}

/**
 * KV-first lookup with D1 fallback. On a D1 hit we *warm* the KV cache so the
 * next request is a sub-millisecond edge read. Cache writes are wrapped in
 * `ctx.waitUntil` so they never block the proxy response.
 */
async function resolveSubdomain(
  subdomain: string,
  env: Env,
  ctx: ExecutionContext,
): Promise<CacheLookup> {
  // 1. KV read.
  let kvValue: string | null = null;
  try {
    kvValue = await env.UCSPYAYSPACE_KV.get(cacheKey(subdomain), { type: "text" });
  } catch (err) {
    logError("kv_read_failed", err, { subdomain });
  }

  if (kvValue !== null && kvValue.length > 0) {
    // Negative-cache hit: we already know this subdomain does not exist.
    if (kvValue === NEGATIVE_CACHE_VALUE) return { record: null, cacheHit: true };
    // Cache HIT. Tolerate legacy entries that are just a target_url string.
    const parsed = parseCacheValue(kvValue);
    if (parsed) return { record: parsed, cacheHit: true };
    // Unparseable cache entry — fall through to D1 to self-heal.
    logInfo("kv_cache_unparseable", { subdomain });
  }

  // 2. D1 fallback.
  let d1Row: SubdomainRecord | null = null;
  let d1Ok = false;
  try {
    const row = await env.DB.prepare(
      "SELECT target_url, status, mode FROM subdomains WHERE subdomain = ? LIMIT 1",
    )
      .bind(subdomain)
      .first<SubdomainRecord>();
    d1Ok = true;
    if (row && typeof row.target_url === "string") {
      d1Row = {
        target_url: row.target_url,
        status: row.status ?? "active",
        mode: row.mode === "builder" ? "builder" : "proxy",
      };
    }
  } catch (err) {
    // Transient D1 failure: do NOT negative-cache, or an outage would pin
    // every subdomain as "missing" for the negative TTL.
    logError("d1_lookup_failed", err, { subdomain });
  }

  if (d1Row) {
    // Warm the KV cache in the background — never blocks the response.
    warmCache(env, ctx, subdomain, JSON.stringify(d1Row), KV_CACHE_TTL_SECONDS);
    return { record: d1Row, cacheHit: false };
  }

  if (d1Ok) {
    // Authoritative "no such subdomain" — short negative cache.
    warmCache(env, ctx, subdomain, NEGATIVE_CACHE_VALUE, NEGATIVE_CACHE_TTL_SECONDS);
  }

  return { record: null, cacheHit: false };
}

function parseCacheValue(raw: string): SubdomainRecord | null {
  // New shape: JSON { target_url, status }.
  if (raw.startsWith("{")) {
    try {
      const obj = JSON.parse(raw) as Partial<SubdomainRecord>;
      if (typeof obj.target_url === "string") {
        // Normalize `null` (portal may serialize a SQL NULL) and unknown
        // values back to "active" so an odd cache entry can't silently
        // bypass the maintenance/suspended branches.
        const status = typeof obj.status === "string" ? obj.status.toLowerCase() : "active";
        const mode = obj.mode === "builder" ? "builder" : "proxy";
        return { target_url: obj.target_url, status, mode };
      }
    } catch {
      return null;
    }
    return null;
  }
  // Legacy shape: bare target_url string.
  if (/^https?:\/\//.test(raw)) {
    return { target_url: raw, status: "active", mode: "proxy" };
  }
  return null;
}

// -----------------------------------------------------------------------------
// Origin whitelist (defense-in-depth — portal is the gatekeeper)
// -----------------------------------------------------------------------------

function isWhitelistedOrigin(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  return ALLOWED_ORIGIN_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

// -----------------------------------------------------------------------------
// Status pages
// -----------------------------------------------------------------------------

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function maintenancePage(subdomain: string, rootDomain: string): Response {
  const fqdn = `${subdomain}.${rootDomain}`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="robots" content="noindex,nofollow" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Under maintenance · ${escapeHtml(fqdn)}</title>
<style>
  :root { color-scheme: dark; }
  html, body { margin: 0; background: #09090b; color: #e4e4e7; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .wrap { max-width: 560px; margin: 18vh auto; padding: 0 24px; }
  .pill { display: inline-block; padding: 4px 10px; border: 1px solid #facc15; color: #facc15; border-radius: 999px; font: 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .04em; text-transform: uppercase; }
  h1 { margin: 18px 0 8px; font-size: 28px; font-weight: 600; letter-spacing: -0.01em; }
  p { margin: 0 0 16px; color: #a1a1aa; line-height: 1.55; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #e4e4e7; background: #18181b; border: 1px solid #27272a; padding: 1px 6px; border-radius: 4px; }
  hr { border: 0; border-top: 1px solid #27272a; margin: 28px 0 18px; }
  .sub { font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; color: #71717a; }
</style>
</head>
<body>
<main class="wrap">
  <span class="pill">503 · Maintenance</span>
  <h1>This portfolio is briefly down for maintenance.</h1>
  <p>The owner of <code>${escapeHtml(fqdn)}</code> has paused their site to ship an update. Please check back in a few minutes.</p>
  <hr />
  <p class="sub">UCSPyaySpace · ucspyayspace-router</p>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Edge-Router": "ucspyayspace",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function suspendedPage(subdomain: string, rootDomain: string): Response {
  const fqdn = `${subdomain}.${rootDomain}`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="robots" content="noindex,nofollow" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Suspended · ${escapeHtml(fqdn)}</title>
<style>
  :root { color-scheme: dark; }
  html, body { margin: 0; background: #09090b; color: #e4e4e7; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .wrap { max-width: 560px; margin: 18vh auto; padding: 0 24px; }
  .pill { display: inline-block; padding: 4px 10px; border: 1px solid #ef4444; color: #ef4444; border-radius: 999px; font: 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .04em; text-transform: uppercase; }
  h1 { margin: 18px 0 8px; font-size: 28px; font-weight: 600; letter-spacing: -0.01em; }
  p { margin: 0 0 16px; color: #a1a1aa; line-height: 1.55; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #e4e4e7; background: #18181b; border: 1px solid #27272a; padding: 1px 6px; border-radius: 4px; }
  hr { border: 0; border-top: 1px solid #27272a; margin: 28px 0 18px; }
  .sub { font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; color: #71717a; }
</style>
</head>
<body>
<main class="wrap">
  <span class="pill">403 · Suspended</span>
  <h1>This portfolio has been suspended.</h1>
  <p><code>${escapeHtml(fqdn)}</code> has been suspended by an administrator. If you believe this is a mistake, contact the UCSPyaySpace team.</p>
  <hr />
  <p class="sub">UCSPyaySpace · ucspyayspace-router</p>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Edge-Router": "ucspyayspace",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function notFoundPage(rootDomain: string): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="robots" content="noindex,nofollow" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>404 · Subdomain not found</title>
<style>
  :root { color-scheme: dark; }
  html, body { margin: 0; background: #09090b; color: #e4e4e7; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .wrap { max-width: 560px; margin: 18vh auto; padding: 0 24px; }
  .pill { display: inline-block; padding: 4px 10px; border: 1px solid #22d3ee; color: #22d3ee; border-radius: 999px; font: 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .04em; text-transform: uppercase; }
  h1 { margin: 18px 0 8px; font-size: 28px; font-weight: 600; letter-spacing: -0.01em; }
  p { margin: 0 0 16px; color: #a1a1aa; line-height: 1.55; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #e4e4e7; background: #18181b; border: 1px solid #27272a; padding: 1px 6px; border-radius: 4px; }
  a { color: #22d3ee; text-decoration: none; border-bottom: 1px solid #155e75; }
  hr { border: 0; border-top: 1px solid #27272a; margin: 28px 0 18px; }
  .sub { font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; color: #71717a; }
</style>
</head>
<body>
<main class="wrap">
  <span class="pill">404 · Not found</span>
  <h1>This subdomain is not claimed.</h1>
  <p>The host you visited doesn't point to any UCSPyaySpace portfolio yet. Browse the showcase on <a href="https://${escapeHtml(rootDomain)}/showcase">${escapeHtml(rootDomain)}/showcase</a> or claim your own at <a href="https://${escapeHtml(rootDomain)}/dashboard">${escapeHtml(rootDomain)}/dashboard</a>.</p>
  <hr />
  <p class="sub">UCSPyaySpace · ucspyayspace-router</p>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Edge-Router": "ucspyayspace",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

// -----------------------------------------------------------------------------
// Reverse proxy (zero-redirect)
// -----------------------------------------------------------------------------

function buildOutgoingHeaders(
  request: Request,
  targetOrigin: URL,
  originalHost: string,
): Headers {
  const outgoing = new Headers();
  request.headers.forEach((value, key) => {
    if (HOP_BY_HOP.has(key.toLowerCase())) return;
    outgoing.set(key, value);
  });
  // AGENTS.md §4 rule 1: rewrite `Host` so upstream sees its own hostname.
  outgoing.set("Host", targetOrigin.host);
  // Forward the *original* visitor host (`<sub>.<ROOT_DOMAIN>`), which is what
  // `X-Forwarded-Host` is for. `X-Forwarded-Proto` lets frameworks emit the
  // correct scheme in absolute URLs. Both are overwritten (never trusted from
  // the client) to prevent header spoofing.
  outgoing.set("X-Forwarded-Host", originalHost);
  outgoing.set("X-Forwarded-Proto", "https");
  return outgoing;
}

/**
 * Rewrite a `Location` header value so it points back to
 * `<subdomain>.<ROOT_DOMAIN>` instead of the upstream origin. Returns the
 * rewritten string, or `null` if the header should be dropped.
 */
function rewriteLocation(
  locationHeader: string,
  targetOrigin: URL,
  subdomain: string,
  rootDomain: string,
): string | null {
  const fqdn = `${subdomain}.${rootDomain}`;
  // Absolute URL on the upstream origin → swap the origin.
  try {
    const parsed = new URL(locationHeader);
    if (
      parsed.protocol === targetOrigin.protocol &&
      parsed.hostname.toLowerCase() === targetOrigin.hostname.toLowerCase() &&
      (parsed.port || "") === (targetOrigin.port || "")
    ) {
      parsed.protocol = "https:";
      parsed.host = fqdn;
      return parsed.toString();
    }
    // Foreign origin redirect — don't rewrite (would corrupt the response).
    return locationHeader;
  } catch {
    // Not absolute. Treat as a path (or protocol-relative) on our host.
    if (locationHeader.startsWith("//")) {
      // protocol-relative — keep the path/query but force our origin.
      const slashIdx = locationHeader.indexOf("/", 2);
      const tail = slashIdx === -1 ? "/" : locationHeader.slice(slashIdx);
      return `https://${fqdn}${tail}`;
    }
    if (locationHeader.startsWith("/")) {
      return `https://${fqdn}${locationHeader}`;
    }
    // Relative (no slash) — best-effort root-relative rewrite.
    return `https://${fqdn}/${locationHeader}`;
  }
}

async function proxyToOrigin(
  request: Request,
  targetOrigin: URL,
  subdomain: string,
  rootDomain: string,
): Promise<Response> {
  // `request.body` is streamed directly so we never buffer large uploads
  // (Workers runtime-patterns: stream request and response bodies).
  // GET/HEAD must not carry a body (`Request` rejects it at runtime).
  const init: RequestInit = {
    method: request.method,
    headers: buildOutgoingHeaders(request, targetOrigin, `${subdomain}.${rootDomain}`),
    body: request.body,
    redirect: "manual",
  };

  const upstream = await fetch(targetOrigin.toString(), init);

  const responseHeaders = new Headers(upstream.headers);
  // Strip hop-by-hop response headers before re-emitting.
  HOP_BY_HOP.forEach((h) => responseHeaders.delete(h));

  const status = upstream.status;
  const isRedirect = status >= 300 && status < 400;
  if (isRedirect) {
    const loc = responseHeaders.get("Location");
    if (loc !== null) {
      const rewritten = rewriteLocation(loc, targetOrigin, subdomain, rootDomain);
      if (rewritten === null) {
        responseHeaders.delete("Location");
      } else {
        responseHeaders.set("Location", rewritten);
      }
    }
  }

  // Surface the routed target for observability/debug headers.
  responseHeaders.set("X-Edge-Router", "ucspyayspace");
  responseHeaders.set("X-Edge-Router-Cache", "bypass");

  // Proxy the upstream status *as-is* — a 404/500 on the student's site must
  // never be flattened to 200. Streaming the body through keeps memory flat.
  return new Response(upstream.body, {
    status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

// -----------------------------------------------------------------------------
// View analytics (non-blocking, ignore `/_next/*` and static files)
// -----------------------------------------------------------------------------

function shouldTrackView(request: Request, url: URL): boolean {
  // Only real page navigations count as views. API calls, form posts, and
  // preflight requests are not "views" and would otherwise inflate counts.
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (IGNORED_PATH_PREFIXES.some((p) => url.pathname.startsWith(p))) return false;
  const lastDot = url.pathname.lastIndexOf(".");
  // No extension at all (typical HTML route) → track.
  if (lastDot === -1) return true;
  // Only treat as a static skip if the dot is in the *final* path segment,
  // so paths like `/blog/post.title` aren't misclassified.
  const lastSlash = url.pathname.lastIndexOf("/");
  if (lastDot < lastSlash) return true;
  const ext = url.pathname.slice(lastDot).toLowerCase();
  return !STATIC_EXTENSIONS.has(ext);
}

/** Collapse a full referrer URL down to its origin (cheap top-referrer data). */
function normalizeReferrer(request: Request, requestUrl: URL, rootDomain: string): string | null {
  // Explicit campaign tag wins (`?ref=` / `?utm_source=`), then the Referer.
  const refParam = requestUrl.searchParams.get("ref") ?? requestUrl.searchParams.get("utm_source");
  if (refParam) return refParam.slice(0, 255);

  const refererHeader = request.headers.get("Referer");
  if (!refererHeader) return null;
  try {
    const ref = new URL(refererHeader);
    // Internal navigation within the same student site isn't a referrer.
    if (ref.hostname.toLowerCase().endsWith(`.${rootDomain}`)) return null;
    return ref.origin.slice(0, 255);
  } catch {
    return null;
  }
}

function todayUtcDateString(): string {
  // YYYY-MM-DD in UTC — matches the analytics rollup granularity.
  return new Date().toISOString().slice(0, 10);
}

async function recordView(
  env: Env,
  subdomain: string,
  referrer: string | null,
): Promise<void> {
  const date = todayUtcDateString();
  const analyticsId = `${subdomain}:${date}`;

  try {
    // Both writes are one batch → a single D1 round trip, executed atomically.
    // The daily upsert is guarded in SQL by `WHERE EXISTS`, so a deleted
    // subdomain can never create orphan analytics rows.
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE subdomains SET total_views = COALESCE(total_views, 0) + 1 WHERE subdomain = ?",
      ).bind(subdomain),
      env.DB.prepare(
        `INSERT INTO daily_analytics (id, subdomain, date, views, top_referrer)
         SELECT ?, ?, ?, 1, ?
         WHERE EXISTS (SELECT 1 FROM subdomains WHERE subdomain = ?)
         ON CONFLICT(id) DO UPDATE SET
           views = views + 1,
           top_referrer = COALESCE(excluded.top_referrer, daily_analytics.top_referrer)`,
      ).bind(analyticsId, subdomain, date, referrer, subdomain),
    ]);
  } catch (err) {
    // Analytics failures must never break the proxy. Just log them.
    logError("analytics_record_failed", err, { subdomain, date });
  }
}

// -----------------------------------------------------------------------------
// Fetch handler
// -----------------------------------------------------------------------------

export default {
  async fetch(request: Request, env: RouterEnv, ctx: ExecutionContext): Promise<Response> {
    const rootDomain = (env.ROOT_DOMAIN ?? "").toLowerCase();
    if (!rootDomain) {
      logError("root_domain_unset", new Error("ROOT_DOMAIN binding missing"));
      return new Response("Edge router misconfigured: ROOT_DOMAIN is not set.", {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    const subdomain = extractSubdomain(request.headers.get("Host"), rootDomain);
    if (!subdomain) {
      // Not a wildcard request — the apex (and any other host) is handled by
      // `apps/portal`. Return a plain 404 so the portal can own the rest.
      return new Response("Not Found", { status: 404 });
    }

    const url = new URL(request.url);
    logInfo("incoming", {
      method: request.method,
      path: url.pathname,
      subdomain,
      cf: (request as Request & { cf?: { country?: string } }).cf?.country ?? null,
    });

    // KV-first lookup with D1 fallback (3600s TTL caching on miss).
    const { record, cacheHit } = await resolveSubdomain(subdomain, env, ctx);
    if (!record) {
      logInfo("subdomain_not_found", { subdomain });
      return notFoundPage(rootDomain);
    }

    logInfo("subdomain_resolved", { subdomain, status: record.status, mode: record.mode ?? "proxy", cacheHit });

    // Status-based pages (rendered without touching the upstream origin).
    if (record.status === "maintenance") return maintenancePage(subdomain, rootDomain);
    if (record.status === "suspended") return suspendedPage(subdomain, rootDomain);

    // Built-in Portfolio Builder mode: route directly via Cloudflare Service
    // Binding `env.PORTAL` to avoid same-zone fetch 504 Gateway time-outs.
    if (record.mode === "builder") {
      const builderUrl = new URL(`https://${rootDomain}`);
      const isAssetOrFramework =
        url.pathname.startsWith("/_next/") ||
        url.pathname.startsWith("/api/assets/") ||
        url.pathname === "/api/portfolio/contact" ||
        url.pathname === "/favicon.ico" ||
        url.pathname === "/icon.svg" ||
        url.pathname === "/logo.svg";

      builderUrl.pathname = isAssetOrFramework
        ? url.pathname
        : `/p/${subdomain}`;
      builderUrl.search = url.search;

      if (shouldTrackView(request, url)) {
        const referrer = normalizeReferrer(request, url, rootDomain);
        ctx.waitUntil(recordView(env, subdomain, referrer));
      }

      try {
        const outgoing = new Headers();
        request.headers.forEach((value, key) => {
          if (HOP_BY_HOP.has(key.toLowerCase())) return;
          outgoing.set(key, value);
        });
        outgoing.set("Host", rootDomain);
        outgoing.set("X-Forwarded-Host", rootDomain);
        outgoing.set("X-Forwarded-Proto", "https");

        const hasBody = request.method !== "GET" && request.method !== "HEAD";
        const portalReq = new Request(builderUrl.toString(), {
          method: request.method,
          headers: outgoing,
          body: hasBody ? request.body : undefined,
          redirect: "manual",
        });

        const upstream = env.PORTAL
          ? await env.PORTAL.fetch(portalReq)
          : await fetch(portalReq);

        const responseHeaders = new Headers(upstream.headers);
        HOP_BY_HOP.forEach((h) => responseHeaders.delete(h));
        responseHeaders.set("X-Edge-Router", "ucspyayspace-builder");
        responseHeaders.set(
          "X-Edge-Router-Transport",
          env.PORTAL ? "service-binding" : "fetch",
        );

        return new Response(upstream.body, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers: responseHeaders,
        });
      } catch (err) {
        logError("builder_proxy_failed", err, {
          subdomain,
          path: url.pathname,
          hasServiceBinding: Boolean(env.PORTAL),
        });
        return new Response("Builder portfolio unreachable.", {
          status: 502,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    }

    // Defense-in-depth: refuse to proxy to a non-whitelisted origin even if a
    // bad entry somehow made it into KV/D1. The portal is the source of truth
    // here, but the router is the last line of defense.
    let targetOrigin: URL;
    try {
      targetOrigin = new URL(record.target_url);
    } catch {
      logError("bad_target_url", new Error("invalid URL in record"), { subdomain });
      return notFoundPage(rootDomain);
    }
    if (!isWhitelistedOrigin(targetOrigin)) {
      logError("origin_not_whitelisted", new Error("upstream origin rejected"), {
        subdomain,
        origin: targetOrigin.origin,
      });
      return notFoundPage(rootDomain);
    }

    // Preserve the inbound path + query on the upstream URL.
    targetOrigin.pathname = url.pathname;
    targetOrigin.search = url.search;

    // Schedule non-blocking view analytics BEFORE the upstream call so it
    // tracks both successful and failed proxies. The promise is bound to
    // `ctx.waitUntil` (never destructured — preserves `this` binding per
    // workers-best-practices).
    if (shouldTrackView(request, url)) {
      const referrer = normalizeReferrer(request, url, rootDomain);
      ctx.waitUntil(recordView(env, subdomain, referrer));
    }

    try {
      return await proxyToOrigin(request, targetOrigin, subdomain, rootDomain);
    } catch (err) {
      logError("proxy_fetch_failed", err, {
        subdomain,
        origin: targetOrigin.origin,
        path: url.pathname,
      });
      return new Response("Upstream origin unreachable.", {
        status: 502,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  },

  /**
   * Automated origin health check (every 6 hours via `[triggers] crons`).
   * Pings each active subdomain's target_url and records `last_health_status`
   * + `last_checked_at` in D1.
   */
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runOriginHealthChecks(env));
  },
} satisfies ExportedHandler<Env>;

async function pingOrigin(targetUrl: string): Promise<number> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    let res = await fetch(targetUrl, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "UCSPyaySpace-HealthCron/1.0" },
    });
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await fetch(targetUrl, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "UCSPyaySpace-HealthCron/1.0" },
      });
    }
    return res.status;
  } catch {
    return 0;
  } finally {
    clearTimeout(timer);
  }
}

async function runOriginHealthChecks(env: Env): Promise<void> {
  try {
    const res = await env.DB.prepare(
      "SELECT id, subdomain, target_url FROM subdomains WHERE status = 'active' AND COALESCE(mode, 'proxy') != 'builder'",
    ).all<{ id: string; subdomain: string; target_url: string }>();

    const rows = res.results ?? [];
    if (rows.length === 0) return;

    const checkedAt = Math.floor(Date.now() / 1000);
    const statements: D1PreparedStatement[] = [];

    for (const row of rows) {
      const status = await pingOrigin(row.target_url);
      statements.push(
        env.DB.prepare(
          "UPDATE subdomains SET last_health_status = ?, last_checked_at = ? WHERE id = ?",
        ).bind(status, checkedAt, row.id),
      );
      logInfo("cron_health_checked", {
        subdomain: row.subdomain,
        status,
      });
    }

    await env.DB.batch(statements);
  } catch (err) {
    logError("cron_health_failed", err);
  }
}
