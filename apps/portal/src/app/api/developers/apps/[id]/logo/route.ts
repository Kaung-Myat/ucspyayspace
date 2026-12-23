import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isMigrationMissingError } from "@/lib/oauth";
import { getR2Bucket, MAX_IMAGE_BYTES } from "@/lib/r2";

const ALLOWED_TYPES = new Map<string, string>([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
]);

interface RouteContext {
  params: Promise<{ id: string }>;
}

function extractLogoKey(logoUrl: string | null | undefined): string | null {
  if (!logoUrl) return null;
  try {
    const parsed = new URL(logoUrl, "http://localhost");
    const key = parsed.searchParams.get("key");
    if (key && /^oauth-logos\/[a-zA-Z0-9_-]+-\d+\.(png|jpg|webp)$/.test(key)) {
      return key;
    }
  } catch {
    // ignore malformed URLs
  }
  return null;
}

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const db = await getDb();

  let existing: { id: string; client_id: string; logo_url?: string | null } | null = null;
  try {
    existing = await db
      .prepare(
        "SELECT id, client_id, logo_url FROM oauth_clients WHERE id = ? AND owner_user_id = ? LIMIT 1",
      )
      .bind(id, session.user.id)
      .first();
  } catch (err) {
    if (isMigrationMissingError(err)) {
      return NextResponse.json(
        { error: "Please apply migration 0008_oauth_upgrades.sql before uploading app logos." },
        { status: 503 },
      );
    }
    throw err;
  }

  if (!existing) {
    return NextResponse.json({ error: "OAuth app not found." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = formData.get("file") ?? formData.get("logo");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No image file provided." }, { status: 400 });
  }

  const contentType = file.type.trim().toLowerCase();
  const ext = ALLOWED_TYPES.get(contentType);
  if (!ext) {
    return NextResponse.json(
      { error: "Logo must be a PNG, JPEG, or WebP image." },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Logo file size must be between 1 byte and 2 MB." },
      { status: 400 },
    );
  }

  try {
    const bucket = await getR2Bucket();
    const oldKey = extractLogoKey(existing.logo_url);
    if (oldKey) {
      await bucket.delete(oldKey).catch(() => {});
    }

    const r2Key = `oauth-logos/${existing.client_id}-${Date.now()}.${ext}`;
    const bytes = await file.arrayBuffer();
    await bucket.put(r2Key, bytes, {
      httpMetadata: {
        contentType,
        cacheControl: "public, max-age=86400",
      },
    });

    const logoUrl = `/api/oauth/logo?key=${encodeURIComponent(r2Key)}`;
    const now = Math.floor(Date.now() / 1000);
    await db
      .prepare(
        "UPDATE oauth_clients SET logo_url = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?",
      )
      .bind(logoUrl, now, id, session.user.id)
      .run();

    return NextResponse.json({ logo_url: logoUrl });
  } catch (err) {
    console.error("[developers/apps/logo] upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload app logo to storage." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const db = await getDb();

  let existing: { id: string; logo_url?: string | null } | null = null;
  try {
    existing = await db
      .prepare(
        "SELECT id, logo_url FROM oauth_clients WHERE id = ? AND owner_user_id = ? LIMIT 1",
      )
      .bind(id, session.user.id)
      .first();
  } catch (err) {
    if (isMigrationMissingError(err)) {
      return NextResponse.json(
        { error: "Please apply migration 0008_oauth_upgrades.sql first." },
        { status: 503 },
      );
    }
    throw err;
  }

  if (!existing) {
    return NextResponse.json({ error: "OAuth app not found." }, { status: 404 });
  }

  try {
    const oldKey = extractLogoKey(existing.logo_url);
    if (oldKey) {
      const bucket = await getR2Bucket();
      await bucket.delete(oldKey).catch(() => {});
    }

    await db
      .prepare(
        "UPDATE oauth_clients SET logo_url = NULL, updated_at = ? WHERE id = ? AND owner_user_id = ?",
      )
      .bind(Math.floor(Date.now() / 1000), id, session.user.id)
      .run();

    return NextResponse.json({ logo_url: null });
  } catch (err) {
    console.error("[developers/apps/logo] delete error:", err);
    return NextResponse.json({ error: "Failed to remove app logo." }, { status: 500 });
  }
}
