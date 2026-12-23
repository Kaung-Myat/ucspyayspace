import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getR2Bucket } from "@/lib/r2";
import { logAdminAudit } from "@/lib/admin-modules";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing asset id" }, { status: 400 });
  }

  const db = await getDb();
  const asset = await db
    .prepare(
      `SELECT id, user_id, r2_key, category, size_bytes
       FROM media_assets
       WHERE id = ?
       LIMIT 1`,
    )
    .bind(id)
    .first<{
      id: string;
      user_id: string;
      r2_key: string;
      category: string;
      size_bytes: number;
    }>();

  if (!asset) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  const bucket = await getR2Bucket();
  await bucket.delete(asset.r2_key);
  await db.prepare("DELETE FROM media_assets WHERE id = ?").bind(id).run();

  await logAdminAudit({
    actorUserId: session.user.id,
    actorEmail: session.user.email ?? "admin",
    action: "asset.delete",
    targetType: "media_asset",
    targetId: id,
    details: {
      r2Key: asset.r2_key,
      category: asset.category,
      sizeBytes: asset.size_bytes,
      ownerUserId: asset.user_id,
    },
  });

  return NextResponse.json({ ok: true, id, deletedKey: asset.r2_key });
}
