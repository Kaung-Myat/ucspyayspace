import { getDb } from "./db";
import { getThumbnailUrl } from "./utils";

export interface PlatformStats {
  totalStudents: number;
  activeSubdomains: number;
  totalViews: number;
}

export interface ShowcaseItem {
  id: string;
  subdomain: string;
  targetUrl: string;
  title: string;
  academicYear: string | null;
  techStack: string[];
  thumbnailUrl: string;
  status: "active" | "maintenance" | "suspended";
  totalViews: number;
  ownerName: string;
  ownerAvatarUrl: string | null;
  githubUsername: string | null;
}

export interface ShowcaseData {
  items: ShowcaseItem[];
  years: string[];
  techTags: string[];
}

function parseTechStack(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === "string")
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

export async function getPlatformStats(): Promise<PlatformStats> {
  try {
    const db = await getDb();
    const [studentsRow, subdomainsRow] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS cnt FROM users").first<{ cnt: number }>(),
      db
        .prepare(
          "SELECT COUNT(*) AS active_cnt, COALESCE(SUM(total_views), 0) AS views_sum FROM subdomains WHERE status = 'active'",
        )
        .first<{ active_cnt: number; views_sum: number }>(),
    ]);

    return {
      totalStudents: Number(studentsRow?.cnt ?? 0),
      activeSubdomains: Number(subdomainsRow?.active_cnt ?? 0),
      totalViews: Number(subdomainsRow?.views_sum ?? 0),
    };
  } catch {
    return {
      totalStudents: 0,
      activeSubdomains: 0,
      totalViews: 0,
    };
  }
}

interface RawShowcaseRow {
  id: string;
  subdomain: string;
  target_url: string;
  title: string | null;
  academic_year: string | null;
  tech_stack: string | null;
  thumbnail_url: string | null;
  status: string | null;
  total_views: number | null;
  owner_name: string | null;
  owner_avatar_url: string | null;
  github_username: string | null;
}

export const ACADEMIC_YEARS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "Final Year",
  "Alumni",
] as const;

export async function getShowcaseData(): Promise<ShowcaseData> {
  try {
    const db = await getDb();
    const result = await db
      .prepare(
        `SELECT
           s.id,
           s.subdomain,
           s.target_url,
           s.title,
           s.academic_year,
           s.tech_stack,
           s.thumbnail_url,
           s.status,
           s.total_views,
           u.name AS owner_name,
           u.avatar_url AS owner_avatar_url,
           u.github_username
         FROM subdomains s
         INNER JOIN users u ON s.user_id = u.id
         WHERE s.show_in_showcase = 1
           AND s.status != 'suspended'
         ORDER BY s.total_views DESC, s.created_at DESC`,
      )
      .all<RawShowcaseRow>();

    const rows = result.results ?? [];
    const techSet = new Set<string>();
    const yearSet = new Set<string>();

    const items: ShowcaseItem[] = rows.map((row) => {
      const techStack = parseTechStack(row.tech_stack);
      techStack.forEach((tag) => techSet.add(tag));
      if (row.academic_year) yearSet.add(row.academic_year);

      const status =
        row.status === "maintenance" || row.status === "suspended"
          ? row.status
          : "active";

      return {
        id: row.id,
        subdomain: row.subdomain,
        targetUrl: row.target_url,
        title: row.title?.trim() || row.subdomain,
        academicYear: row.academic_year,
        techStack,
        thumbnailUrl: getThumbnailUrl(row.target_url, row.thumbnail_url),
        status,
        totalViews: Number(row.total_views ?? 0),
        ownerName: row.owner_name?.trim() || "UCSPyay Student",
        ownerAvatarUrl: row.owner_avatar_url,
        githubUsername: row.github_username,
      };
    });

    const years = ACADEMIC_YEARS.filter((y) => yearSet.has(y));
    const techTags = Array.from(techSet).sort((a, b) => a.localeCompare(b));

    return { items, years, techTags };
  } catch {
    return { items: [], years: [], techTags: [] };
  }
}
