import { getDb } from "./db";
import { getThumbnailUrl } from "./utils";

export const MAX_SUBDOMAINS_PER_USER = 3;
export const SUBDOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$/;

export interface SubdomainRecord {
  id: string;
  subdomain: string;
  targetUrl: string;
  userId: string;
  title: string;
  academicYear: string | null;
  techStack: string[];
  thumbnailUrl: string | null;
  previewUrl: string;
  showInShowcase: boolean;
  status: "active" | "maintenance" | "suspended";
  lastHealthStatus: number;
  lastCheckedAt: number | null;
  totalViews: number;
  createdAt: number;
  updatedAt: number;
}

export interface DailyAnalyticsPoint {
  date: string;
  views: number;
  topReferrer: string | null;
}

interface RawSubdomainRow {
  id: string;
  subdomain: string;
  target_url: string;
  user_id: string;
  title: string | null;
  academic_year: string | null;
  tech_stack: string | null;
  thumbnail_url: string | null;
  show_in_showcase: number | null;
  status: string | null;
  last_health_status: number | null;
  last_checked_at: number | null;
  total_views: number | null;
  created_at: number | null;
  updated_at: number | null;
}

export function parseTechStack(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((x): x is string => typeof x === "string")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  } catch {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export function normalizeTechStack(input: unknown): string[] {
  const list = Array.isArray(input)
    ? input.filter((x): x is string => typeof x === "string")
    : typeof input === "string"
      ? input.split(",")
      : [];

  const unique = new Set<string>();
  for (const item of list) {
    const clean = item.trim().slice(0, 32);
    if (clean) unique.add(clean);
    if (unique.size >= 10) break;
  }
  return Array.from(unique);
}

function mapRow(row: RawSubdomainRow): SubdomainRecord {
  const status =
    row.status === "maintenance" || row.status === "suspended"
      ? row.status
      : "active";

  return {
    id: row.id,
    subdomain: row.subdomain,
    targetUrl: row.target_url,
    userId: row.user_id,
    title: row.title?.trim() || row.subdomain,
    academicYear: row.academic_year,
    techStack: parseTechStack(row.tech_stack),
    thumbnailUrl: row.thumbnail_url,
    previewUrl: getThumbnailUrl(row.target_url, row.thumbnail_url),
    showInShowcase: Boolean(row.show_in_showcase),
    status,
    lastHealthStatus: Number(row.last_health_status ?? 0),
    lastCheckedAt: row.last_checked_at ? Number(row.last_checked_at) : null,
    totalViews: Number(row.total_views ?? 0),
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

export async function getUserSubdomains(userId: string): Promise<SubdomainRecord[]> {
  const db = await getDb();
  const res = await db
    .prepare(
      `SELECT id, subdomain, target_url, user_id, title, academic_year,
              tech_stack, thumbnail_url, show_in_showcase, status,
              last_health_status, last_checked_at, total_views, created_at, updated_at
       FROM subdomains
       WHERE user_id = ?
       ORDER BY created_at DESC`,
    )
    .bind(userId)
    .all<RawSubdomainRow>();

  return (res.results ?? []).map(mapRow);
}

export async function getUserSubdomainById(
  id: string,
  userId: string,
): Promise<SubdomainRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT id, subdomain, target_url, user_id, title, academic_year,
              tech_stack, thumbnail_url, show_in_showcase, status,
              last_health_status, last_checked_at, total_views, created_at, updated_at
       FROM subdomains
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
    )
    .bind(id, userId)
    .first<RawSubdomainRow>();

  return row ? mapRow(row) : null;
}

export async function getUserAnalytics(
  subdomains: string[],
  days = 30,
): Promise<{
  series: DailyAnalyticsPoint[];
  referrers: { referrer: string; views: number }[];
}> {
  if (subdomains.length === 0) {
    return { series: [], referrers: [] };
  }

  const db = await getDb();
  const placeholders = subdomains.map(() => "?").join(",");
  const since = new Date(Date.now() - (days - 1) * 86400 * 1000)
    .toISOString()
    .slice(0, 10);

  const res = await db
    .prepare(
      `SELECT date, SUM(views) AS views, MAX(top_referrer) AS top_referrer
       FROM daily_analytics
       WHERE subdomain IN (${placeholders}) AND date >= ?
       GROUP BY date
       ORDER BY date ASC`,
    )
    .bind(...subdomains, since)
    .all<{ date: string; views: number; top_referrer: string | null }>();

  const refRes = await db
    .prepare(
      `SELECT top_referrer AS referrer, SUM(views) AS views
       FROM daily_analytics
       WHERE subdomain IN (${placeholders})
         AND date >= ?
         AND top_referrer IS NOT NULL
         AND TRIM(top_referrer) != ''
       GROUP BY top_referrer
       ORDER BY views DESC
       LIMIT 8`,
    )
    .bind(...subdomains, since)
    .all<{ referrer: string; views: number }>();

  const byDate = new Map<string, DailyAnalyticsPoint>();
  for (const row of res.results ?? []) {
    byDate.set(row.date, {
      date: row.date,
      views: Number(row.views ?? 0),
      topReferrer: row.top_referrer,
    });
  }

  // Fill missing days so the chart timeline is continuous
  const series: DailyAnalyticsPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(0, 10);
    series.push(byDate.get(d) ?? { date: d, views: 0, topReferrer: null });
  }

  const referrers = (refRes.results ?? []).map((r) => ({
    referrer: r.referrer,
    views: Number(r.views ?? 0),
  }));

  return { series, referrers };
}

/**
 * Server-side origin ping check (HEAD with GET fallback for 405/403).
 * Never follows infinite redirects; times out after 7 seconds.
 */
export async function verifyOriginHealth(
  targetUrl: string,
): Promise<{ ok: boolean; status: number; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    let res = await fetch(targetUrl, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "UCSPyaySpace-OriginCheck/1.0" },
    });

    // Some static hosts reject HEAD requests
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await fetch(targetUrl, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "UCSPyaySpace-OriginCheck/1.0" },
      });
    }

    const ok = res.status >= 200 && res.status < 400;
    return {
      ok,
      status: res.status,
      error: ok ? undefined : `Origin returned HTTP ${res.status}`,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Origin request timed out."
          : err.message
        : "Origin unreachable.";
    return { ok: false, status: 0, error: message };
  } finally {
    clearTimeout(timeout);
  }
}

export function isValidOptionalHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
