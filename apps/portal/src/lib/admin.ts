import { getDb } from "./db";

export interface AdminOverviewStats {
  totalStudents: number;
  activeSubdomains: number;
  suspendedSubdomains: number;
  maintenanceSubdomains: number;
  totalViews: number;
  failingOrigins: AdminSubdomainRow[];
}

export interface AdminSubdomainRow {
  id: string;
  subdomain: string;
  targetUrl: string;
  title: string;
  status: "active" | "maintenance" | "suspended";
  lastHealthStatus: number;
  lastCheckedAt: number | null;
  totalViews: number;
  showInShowcase: boolean;
  createdAt: number;
  ownerEmail: string;
  ownerName: string;
}

export interface ReservedKeywordRow {
  keyword: string;
  reason: string | null;
}

interface RawAdminSubdomain {
  id: string;
  subdomain: string;
  target_url: string;
  title: string | null;
  status: string | null;
  last_health_status: number | null;
  last_checked_at: number | null;
  total_views: number | null;
  show_in_showcase: number | null;
  created_at: number | null;
  owner_email: string | null;
  owner_name: string | null;
}

function mapAdminSubdomain(row: RawAdminSubdomain): AdminSubdomainRow {
  const status =
    row.status === "maintenance" || row.status === "suspended"
      ? row.status
      : "active";

  return {
    id: row.id,
    subdomain: row.subdomain,
    targetUrl: row.target_url,
    title: row.title?.trim() || row.subdomain,
    status,
    lastHealthStatus: Number(row.last_health_status ?? 0),
    lastCheckedAt: row.last_checked_at ? Number(row.last_checked_at) : null,
    totalViews: Number(row.total_views ?? 0),
    showInShowcase: Boolean(row.show_in_showcase),
    createdAt: Number(row.created_at ?? 0),
    ownerEmail: row.owner_email ?? "unknown",
    ownerName: row.owner_name?.trim() || row.owner_email || "Student",
  };
}

export async function getAllSubdomainsForAdmin(): Promise<AdminSubdomainRow[]> {
  const db = await getDb();
  const res = await db
    .prepare(
      `SELECT
         s.id, s.subdomain, s.target_url, s.title, s.status,
         s.last_health_status, s.last_checked_at, s.total_views,
         s.show_in_showcase, s.created_at,
         u.email AS owner_email, u.name AS owner_name
       FROM subdomains s
       LEFT JOIN users u ON s.user_id = u.id
       ORDER BY s.created_at DESC`,
    )
    .all<RawAdminSubdomain>();

  return (res.results ?? []).map(mapAdminSubdomain);
}

export async function getAdminOverview(): Promise<AdminOverviewStats> {
  const db = await getDb();
  const [studentsRow, countsRow, failingRes] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS cnt FROM users").first<{ cnt: number }>(),
    db
      .prepare(
        `SELECT
           SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_cnt,
           SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) AS suspended_cnt,
           SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) AS maintenance_cnt,
           COALESCE(SUM(total_views), 0) AS views_sum
         FROM subdomains`,
      )
      .first<{
        active_cnt: number | null;
        suspended_cnt: number | null;
        maintenance_cnt: number | null;
        views_sum: number | null;
      }>(),
    db
      .prepare(
        `SELECT
           s.id, s.subdomain, s.target_url, s.title, s.status,
           s.last_health_status, s.last_checked_at, s.total_views,
           s.show_in_showcase, s.created_at,
           u.email AS owner_email, u.name AS owner_name
         FROM subdomains s
         LEFT JOIN users u ON s.user_id = u.id
         WHERE s.status = 'active'
           AND (s.last_health_status IS NULL OR s.last_health_status < 200 OR s.last_health_status >= 400)
         ORDER BY s.last_checked_at DESC
         LIMIT 20`,
      )
      .all<RawAdminSubdomain>(),
  ]);

  return {
    totalStudents: Number(studentsRow?.cnt ?? 0),
    activeSubdomains: Number(countsRow?.active_cnt ?? 0),
    suspendedSubdomains: Number(countsRow?.suspended_cnt ?? 0),
    maintenanceSubdomains: Number(countsRow?.maintenance_cnt ?? 0),
    totalViews: Number(countsRow?.views_sum ?? 0),
    failingOrigins: (failingRes.results ?? []).map(mapAdminSubdomain),
  };
}

export async function getReservedKeywords(): Promise<ReservedKeywordRow[]> {
  const db = await getDb();
  const res = await db
    .prepare("SELECT keyword, reason FROM reserved_keywords ORDER BY keyword ASC")
    .all<ReservedKeywordRow>();

  return res.results ?? [];
}
