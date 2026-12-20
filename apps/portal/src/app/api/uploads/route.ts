import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  assetPublicPath,
  getR2Bucket,
  getUserStorageUsageBytes,
  MAX_USER_QUOTA_BYTES,
  resolveAllowedUpload,
  type AssetCategory,
} from "@/lib/r2";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<AssetCategory>([
  "avatar",
  "project",
  "thumbnail",
  "resume",
]);

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = await getDb();
    const usedBytes = await getUserStorageUsageBytes(session.user.id);
    const list = await db
      .prepare(
        `SELECT id, r2_key, category, content_type, size_bytes, original_name, created_at
         FROM media_assets
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 50`,
      )
      .bind(session.user.id)
      .all<{
        id: string;
        r2_key: string;
        category: string;
        content_type: string;
        size_bytes: number;
        original_name: string | null;
        created_at: number;
      }>();

    const assets = (list.results ?? []).map((row) => ({
      ...row,
      url: assetPublicPath(row.r2_key),
    }));

    return NextResponse.json({
      usedBytes,
      quotaBytes: MAX_USER_QUOTA_BYTES,
      assets,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load uploads.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawCategory = String(formData.get("category") ?? "project").trim().toLowerCase();

    if (!VALID_CATEGORIES.has(rawCategory as AssetCategory)) {
      return NextResponse.json({ error: "Invalid asset category." }, { status: 400 });
    }
    const category = rawCategory as AssetCategory;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    const check = resolveAllowedUpload(file.type, category);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    if (file.size <= 0 || file.size > check.maxBytes) {
      const limitMb = Math.round(check.maxBytes / (1024 * 1024));
      return NextResponse.json(
        { error: `File must be between 1 byte and ${limitMb} MB.` },
        { status: 400 },
      );
    }

    const usedBytes = await getUserStorageUsageBytes(session.user.id);
    if (usedBytes + file.size > MAX_USER_QUOTA_BYTES) {
      return NextResponse.json(
        {
          error:
            "Storage quota exceeded (25 MB max per student). Delete unused files first.",
        },
        { status: 413 },
      );
    }

    const id = crypto.randomUUID();
    const r2Key = `portfolios/${session.user.id}/${category}-${id}.${check.ext}`;
    const bucket = await getR2Bucket();
    const bytes = await file.arrayBuffer();

    await bucket.put(r2Key, bytes, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
      customMetadata: {
        userId: session.user.id,
        category,
      },
    });

    const db = await getDb();
    await db
      .prepare(
        `INSERT INTO media_assets (id, user_id, r2_key, category, content_type, size_bytes, original_name)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        session.user.id,
        r2Key,
        category,
        file.type,
        file.size,
        file.name.slice(0, 120),
      )
      .run();

    return NextResponse.json({
      id,
      r2Key,
      url: assetPublicPath(r2Key),
      category,
      sizeBytes: file.size,
      usedBytes: usedBytes + file.size,
      quotaBytes: MAX_USER_QUOTA_BYTES,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
