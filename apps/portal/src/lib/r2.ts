import type { R2Bucket } from "@cloudflare/workers-types";
import { getEnv } from "./env";
import { getDb } from "./db";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_USER_QUOTA_BYTES = 25 * 1024 * 1024; // 25 MB per student

export type AssetCategory = "avatar" | "project" | "thumbnail" | "resume";

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ["image/webp", "webp"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
]);

const ALLOWED_RESUME_TYPES = new Map<string, string>([
  ["application/pdf", "pdf"],
]);

export function resolveAllowedUpload(
  contentType: string,
  category: AssetCategory,
): { ok: true; ext: string; maxBytes: number } | { ok: false; error: string } {
  const normalized = contentType.trim().toLowerCase();
  if (category === "resume") {
    const ext = ALLOWED_RESUME_TYPES.get(normalized);
    if (!ext) {
      return { ok: false, error: "Resume must be a PDF file." };
    }
    return { ok: true, ext, maxBytes: MAX_PDF_BYTES };
  }

  const ext = ALLOWED_IMAGE_TYPES.get(normalized);
  if (!ext) {
    return {
      ok: false,
      error: "Images must be WebP, PNG, or JPEG.",
    };
  }
  return { ok: true, ext, maxBytes: MAX_IMAGE_BYTES };
}

export async function getR2Bucket(): Promise<R2Bucket> {
  const env = await getEnv();
  if (!env.UCSPYAYSPACE_ASSETS) {
    throw new Error("Cloudflare R2 binding 'UCSPYAYSPACE_ASSETS' is not available.");
  }
  return env.UCSPYAYSPACE_ASSETS;
}

export async function getUserStorageUsageBytes(userId: string): Promise<number> {
  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT COALESCE(SUM(size_bytes), 0) AS total FROM media_assets WHERE user_id = ?",
    )
    .bind(userId)
    .first<{ total: number }>();
  return Number(row?.total ?? 0);
}

export function assetPublicPath(r2Key: string): string {
  return `/api/assets/${r2Key}`;
}

export function sanitizeR2Key(rawSegments: string[]): string | null {
  if (!rawSegments || rawSegments.length === 0) return null;
  const joined = rawSegments.join("/").replace(/^\/+/, "");
  if (!joined || joined.includes("..") || joined.includes("\\")) return null;
  if (!/^portfolios\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(joined)) {
    return null;
  }
  return joined;
}
