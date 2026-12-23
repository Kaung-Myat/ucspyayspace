import { getDb } from "./db";

export interface AdminUserSubdomainSummary {
  id: string;
  subdomain: string;
  mode: "proxy" | "builder";
  status: "active" | "maintenance" | "suspended";
  targetUrl: string;
  totalViews: number;
}

export interface AdminUserRow {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  githubUsername: string | null;
  role: "student" | "admin";
  subdomainQuota: number;
  accountStatus: "active" | "suspended";
  createdAt: number;
  lastLoginAt: number | null;
  subdomains: AdminUserSubdomainSummary[];
  totalViews: number;
}

export interface AdminInsightsData {
  totalUsers: number;
  newUsers7d: number;
  newUsers30d: number;
  totalSubdomains: number;
  newSubdomains7d: number;
  newSubdomains30d: number;
  proxyCount: number;
  builderCount: number;
  publishedPortfolios: number;
  draftOnlyPortfolios: number;
  hostBreakdown: Array<{ label: string; count: number; pct: number }>;
  topPortfolios: Array<{
    id: string;
    subdomain: string;
    mode: "proxy" | "builder";
    ownerEmail: string;
    totalViews: number;
  }>;
  zeroViewSubdomains: Array<{
    id: string;
    subdomain: string;
    mode: "proxy" | "builder";
    ownerEmail: string;
    createdAt: number;
  }>;
}

export interface ShowcaseOpsRow {
  id: string;
  subdomain: string;
  title: string;
  mode: "proxy" | "builder";
  targetUrl: string;
  status: "active" | "maintenance" | "suspended";
  showInShowcase: boolean;
  featured: boolean;
  lastHealthStatus: number;
  lastCheckedAt: number | null;
  totalViews: number;
  ownerEmail: string;
}

export interface AdminAssetRow {
  id: string;
  userId: string;
  ownerEmail: string;
  r2Key: string;
  category: string;
  contentType: string;
  sizeBytes: number;
  createdAt: number;
  isOrphan: boolean;
}

export interface AdminAuditLogRow {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  detailsJson: string | null;
  createdAt: number;
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  level: "info" | "warning" | "success";
  active: boolean;
  createdByEmail: string;
  createdAt: number;
  expiresAt: number | null;
}

export async function logAdminAudit(input: {
  actorUserId?: string | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    const db = await getDb();
    await db
      .prepare(
        `INSERT INTO admin_audit_logs
         (id, actor_user_id, actor_email, action, target_type, target_id, details_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        input.actorUserId ?? null,
        input.actorEmail,
        input.action,
        input.targetType,
        input.targetId ?? null,
        input.details ? JSON.stringify(input.details) : null,
      )
      .run();
  } catch {
    // Non-blocking if migration 0004 has not been applied yet
  }
}

export async function getAdminUsers(): Promise<{
  users: AdminUserRow[];
  migrationNeeded: boolean;
}> {
  const db = await getDb();
  let migrationNeeded = false;

  type RawUser = {
    id: string;
    email: string;
    name: string | null;
    avatar_url: string | null;
    github_username: string | null;
    role: string | null;
    subdomain_quota?: number | null;
    account_status?: string | null;
    created_at: number | null;
    last_login_at?: number | null;
  };

  let rawUsers: RawUser[] = [];
  try {
    const res = await db
      .prepare(
        `SELECT id, email, name, avatar_url, github_username, role,
                subdomain_quota, account_status, created_at, last_login_at
         FROM users
         ORDER BY created_at DESC`,
      )
      .all<RawUser>();
    rawUsers = res.results ?? [];
  } catch {
    migrationNeeded = true;
    const res = await db
      .prepare(
        `SELECT id, email, name, avatar_url, github_username, role, created_at
         FROM users
         ORDER BY created_at DESC`,
      )
      .all<RawUser>();
    rawUsers = res.results ?? [];
  }

  type RawSub = {
    id: string;
    user_id: string;
    subdomain: string;
    mode?: string | null;
    status: string | null;
    target_url: string;
    total_views: number | null;
  };
  let rawSubs: RawSub[] = [];
  try {
    const res = await db
      .prepare(
        `SELECT id, user_id, subdomain, mode, status, target_url, total_views
         FROM subdomains
         ORDER BY created_at DESC`,
      )
      .all<RawSub>();
    rawSubs = res.results ?? [];
  } catch {
    const res = await db
      .prepare(
        `SELECT id, user_id, subdomain, status, target_url, total_views
         FROM subdomains
         ORDER BY created_at DESC`,
      )
      .all<RawSub>();
    rawSubs = res.results ?? [];
  }

  const subsByUser = new Map<string, AdminUserSubdomainSummary[]>();
  for (const s of rawSubs) {
    const mode = s.mode === "builder" ? "builder" : "proxy";
    const status =
      s.status === "maintenance" || s.status === "suspended"
        ? s.status
        : "active";
    const arr = subsByUser.get(s.user_id) ?? [];
    arr.push({
      id: s.id,
      subdomain: s.subdomain,
      mode,
      status,
      targetUrl: s.target_url,
      totalViews: Number(s.total_views ?? 0),
    });
    subsByUser.set(s.user_id, arr);
  }

  const users: AdminUserRow[] = rawUsers.map((u) => {
    const subs = subsByUser.get(u.id) ?? [];
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      avatarUrl: u.avatar_url,
      githubUsername: u.github_username,
      role: u.role === "admin" ? "admin" : "student",
      subdomainQuota: Number(u.subdomain_quota ?? 3),
      accountStatus: u.account_status === "suspended" ? "suspended" : "active",
      createdAt: Number(u.created_at ?? 0),
      lastLoginAt: u.last_login_at ? Number(u.last_login_at) : null,
      subdomains: subs,
      totalViews: subs.reduce((acc, s) => acc + s.totalViews, 0),
    };
  });

  return { users, migrationNeeded };
}

function classifyHost(targetUrl: string, mode: "proxy" | "builder"): string {
  if (mode === "builder") return "UCSPyaySpace Builder";
  const lower = targetUrl.toLowerCase();
  if (lower.includes(".vercel.app")) return "Vercel";
  if (lower.includes(".netlify.app")) return "Netlify";
  if (lower.includes(".github.io")) return "GitHub Pages";
  if (lower.includes(".pages.dev")) return "Cloudflare Pages";
  return "Other HTTPS";
}

export async function getAdminInsights(): Promise<AdminInsightsData> {
  const db = await getDb();
  const nowSec = Math.floor(Date.now() / 1000);
  const d7 = nowSec - 7 * 86400;
  const d30 = nowSec - 30 * 86400;

  const [usersRes, subsRes] = await Promise.all([
    db
      .prepare("SELECT id, created_at FROM users")
      .all<{ id: string; created_at: number | null }>(),
    db
      .prepare(
        `SELECT s.id, s.subdomain, s.target_url, s.total_views, s.created_at,
                u.email AS owner_email, s.mode AS mode
         FROM subdomains s
         LEFT JOIN users u ON s.user_id = u.id
         ORDER BY s.total_views DESC`,
      )
      .all<{
        id: string;
        subdomain: string;
        target_url: string;
        total_views: number | null;
        created_at: number | null;
        owner_email: string | null;
        mode?: string | null;
      }>()
      .catch(() =>
        db
          .prepare(
            `SELECT s.id, s.subdomain, s.target_url, s.total_views, s.created_at,
                    u.email AS owner_email
             FROM subdomains s
             LEFT JOIN users u ON s.user_id = u.id
             ORDER BY s.total_views DESC`,
          )
          .all<{
            id: string;
            subdomain: string;
            target_url: string;
            total_views: number | null;
            created_at: number | null;
            owner_email: string | null;
            mode?: string | null;
          }>(),
      ),
  ]);

  let publishedPortfolios = 0;
  let draftOnlyPortfolios = 0;
  try {
    const pRow = await db
      .prepare(
        `SELECT
           SUM(CASE WHEN published_at IS NOT NULL THEN 1 ELSE 0 END) AS pub_cnt,
           SUM(CASE WHEN published_at IS NULL THEN 1 ELSE 0 END) AS draft_cnt
         FROM portfolios`,
      )
      .first<{ pub_cnt: number | null; draft_cnt: number | null }>();
    publishedPortfolios = Number(pRow?.pub_cnt ?? 0);
    draftOnlyPortfolios = Number(pRow?.draft_cnt ?? 0);
  } catch {
    // ignore if portfolios table missing
  }

  const users = usersRes.results ?? [];
  const subs = subsRes.results ?? [];

  let proxyCount = 0;
  let builderCount = 0;
  const hostCounts = new Map<string, number>();

  for (const s of subs) {
    const mode: "proxy" | "builder" = s.mode === "builder" ? "builder" : "proxy";
    if (mode === "builder") builderCount += 1;
    else proxyCount += 1;

    const host = classifyHost(s.target_url, mode);
    hostCounts.set(host, (hostCounts.get(host) ?? 0) + 1);
  }

  const totalSubs = subs.length || 1;
  const hostBreakdown = Array.from(hostCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / totalSubs) * 100),
    }));

  const topPortfolios = subs.slice(0, 10).map((s) => ({
    id: s.id,
    subdomain: s.subdomain,
    mode: (s.mode === "builder" ? "builder" : "proxy") as "proxy" | "builder",
    ownerEmail: s.owner_email ?? "unknown",
    totalViews: Number(s.total_views ?? 0),
  }));

  const zeroViewSubdomains = subs
    .filter((s) => Number(s.total_views ?? 0) === 0)
    .slice(0, 10)
    .map((s) => ({
      id: s.id,
      subdomain: s.subdomain,
      mode: (s.mode === "builder" ? "builder" : "proxy") as "proxy" | "builder",
      ownerEmail: s.owner_email ?? "unknown",
      createdAt: Number(s.created_at ?? 0),
    }));

  return {
    totalUsers: users.length,
    newUsers7d: users.filter((u) => Number(u.created_at ?? 0) >= d7).length,
    newUsers30d: users.filter((u) => Number(u.created_at ?? 0) >= d30).length,
    totalSubdomains: subs.length,
    newSubdomains7d: subs.filter((s) => Number(s.created_at ?? 0) >= d7).length,
    newSubdomains30d: subs.filter((s) => Number(s.created_at ?? 0) >= d30).length,
    proxyCount,
    builderCount,
    publishedPortfolios,
    draftOnlyPortfolios,
    hostBreakdown,
    topPortfolios,
    zeroViewSubdomains,
  };
}

export async function getShowcaseOpsSubdomains(): Promise<{
  rows: ShowcaseOpsRow[];
  migrationNeeded: boolean;
}> {
  const db = await getDb();
  let migrationNeeded = false;

  type Raw = {
    id: string;
    subdomain: string;
    title: string | null;
    mode?: string | null;
    target_url: string;
    status: string | null;
    show_in_showcase: number | null;
    featured?: number | null;
    last_health_status: number | null;
    last_checked_at: number | null;
    total_views: number | null;
    owner_email: string | null;
  };

  let results: Raw[] = [];
  try {
    const res = await db
      .prepare(
        `SELECT s.id, s.subdomain, s.title, s.mode, s.target_url, s.status,
                s.show_in_showcase, s.featured, s.last_health_status,
                s.last_checked_at, s.total_views, u.email AS owner_email
         FROM subdomains s
         LEFT JOIN users u ON s.user_id = u.id
         ORDER BY s.featured DESC, s.total_views DESC`,
      )
      .all<Raw>();
    results = res.results ?? [];
  } catch {
    migrationNeeded = true;
    const res = await db
      .prepare(
        `SELECT s.id, s.subdomain, s.title, s.target_url, s.status,
                s.show_in_showcase, s.last_health_status,
                s.last_checked_at, s.total_views, u.email AS owner_email
         FROM subdomains s
         LEFT JOIN users u ON s.user_id = u.id
         ORDER BY s.total_views DESC`,
      )
      .all<Raw>();
    results = res.results ?? [];
  }

  return {
    migrationNeeded,
    rows: results.map((r) => ({
      id: r.id,
      subdomain: r.subdomain,
      title: r.title?.trim() || r.subdomain,
      mode: r.mode === "builder" ? "builder" : "proxy",
      targetUrl: r.target_url,
      status:
        r.status === "maintenance" || r.status === "suspended"
          ? r.status
          : "active",
      showInShowcase: Boolean(r.show_in_showcase),
      featured: Boolean(r.featured),
      lastHealthStatus: Number(r.last_health_status ?? 0),
      lastCheckedAt: r.last_checked_at ? Number(r.last_checked_at) : null,
      totalViews: Number(r.total_views ?? 0),
      ownerEmail: r.owner_email ?? "unknown",
    })),
  };
}

export async function getAdminR2Assets(): Promise<{
  assets: AdminAssetRow[];
  totalBytes: number;
  orphanCount: number;
  byCategory: Array<{ category: string; count: number; bytes: number }>;
}> {
  const db = await getDb();

  let assetsRaw: Array<{
    id: string;
    user_id: string;
    r2_key: string;
    category: string;
    content_type: string;
    size_bytes: number;
    created_at: number;
    owner_email: string | null;
  }> = [];

  try {
    const res = await db
      .prepare(
        `SELECT m.id, m.user_id, m.r2_key, m.category, m.content_type,
                m.size_bytes, m.created_at, u.email AS owner_email
         FROM media_assets m
         LEFT JOIN users u ON m.user_id = u.id
         ORDER BY m.created_at DESC
         LIMIT 250`,
      )
      .all<{
        id: string;
        user_id: string;
        r2_key: string;
        category: string;
        content_type: string;
        size_bytes: number;
        created_at: number;
        owner_email: string | null;
      }>();
    assetsRaw = res.results ?? [];
  } catch {
    return { assets: [], totalBytes: 0, orphanCount: 0, byCategory: [] };
  }

  // Collect all JSON strings inside portfolios to detect orphaned R2 keys
  let corpus = "";
  try {
    const pRes = await db
      .prepare("SELECT draft_json, published_json FROM portfolios")
      .all<{ draft_json: string | null; published_json: string | null }>();
    for (const p of pRes.results ?? []) {
      corpus += `${p.draft_json ?? ""}\n${p.published_json ?? ""}\n`;
    }
  } catch {
    // ignore
  }

  const catMap = new Map<string, { count: number; bytes: number }>();
  let totalBytes = 0;
  let orphanCount = 0;

  const assets: AdminAssetRow[] = assetsRaw.map((a) => {
    const sizeBytes = Number(a.size_bytes ?? 0);
    totalBytes += sizeBytes;
    const isOrphan = corpus.length > 0 && !corpus.includes(a.r2_key);
    if (isOrphan) orphanCount += 1;

    const prev = catMap.get(a.category) ?? { count: 0, bytes: 0 };
    catMap.set(a.category, {
      count: prev.count + 1,
      bytes: prev.bytes + sizeBytes,
    });

    return {
      id: a.id,
      userId: a.user_id,
      ownerEmail: a.owner_email ?? "unknown",
      r2Key: a.r2_key,
      category: a.category,
      contentType: a.content_type,
      sizeBytes,
      createdAt: Number(a.created_at ?? 0),
      isOrphan,
    };
  });

  const byCategory = Array.from(catMap.entries()).map(([category, v]) => ({
    category,
    count: v.count,
    bytes: v.bytes,
  }));

  return { assets, totalBytes, orphanCount, byCategory };
}

export async function getAdminAuditLogs(): Promise<{
  logs: AdminAuditLogRow[];
  migrationNeeded: boolean;
}> {
  const db = await getDb();
  try {
    const res = await db
      .prepare(
        `SELECT id, actor_email, action, target_type, target_id, details_json, created_at
         FROM admin_audit_logs
         ORDER BY created_at DESC
         LIMIT 150`,
      )
      .all<{
        id: string;
        actor_email: string;
        action: string;
        target_type: string;
        target_id: string | null;
        details_json: string | null;
        created_at: number;
      }>();

    return {
      migrationNeeded: false,
      logs: (res.results ?? []).map((r) => ({
        id: r.id,
        actorEmail: r.actor_email,
        action: r.action,
        targetType: r.target_type,
        targetId: r.target_id,
        detailsJson: r.details_json,
        createdAt: Number(r.created_at ?? 0),
      })),
    };
  } catch {
    return { logs: [], migrationNeeded: true };
  }
}

export async function getAnnouncements(): Promise<{
  items: AnnouncementRow[];
  migrationNeeded: boolean;
}> {
  const db = await getDb();
  try {
    const res = await db
      .prepare(
        `SELECT id, title, body, level, active, created_by_email, created_at, expires_at
         FROM announcements
         ORDER BY created_at DESC`,
      )
      .all<{
        id: string;
        title: string;
        body: string;
        level: string | null;
        active: number | null;
        created_by_email: string;
        created_at: number;
        expires_at: number | null;
      }>();

    return {
      migrationNeeded: false,
      items: (res.results ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        level:
          r.level === "warning" || r.level === "success" ? r.level : "info",
        active: Boolean(r.active),
        createdByEmail: r.created_by_email,
        createdAt: Number(r.created_at ?? 0),
        expiresAt: r.expires_at ? Number(r.expires_at) : null,
      })),
    };
  } catch {
    return { items: [], migrationNeeded: true };
  }
}

export async function getActiveAnnouncements(): Promise<AnnouncementRow[]> {
  try {
    const db = await getDb();
    const nowSec = Math.floor(Date.now() / 1000);
    const res = await db
      .prepare(
        `SELECT id, title, body, level, active, created_by_email, created_at, expires_at
         FROM announcements
         WHERE active = 1
           AND (expires_at IS NULL OR expires_at > ?)
         ORDER BY created_at DESC
         LIMIT 3`,
      )
      .bind(nowSec)
      .all<{
        id: string;
        title: string;
        body: string;
        level: string | null;
        active: number | null;
        created_by_email: string;
        created_at: number;
        expires_at: number | null;
      }>();

    return (res.results ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      level:
        r.level === "warning" || r.level === "success" ? r.level : "info",
      active: true,
      createdByEmail: r.created_by_email,
      createdAt: Number(r.created_at ?? 0),
      expiresAt: r.expires_at ? Number(r.expires_at) : null,
    }));
  } catch {
    return [];
  }
}
