import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getR2Bucket } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT id, r2_key, user_id FROM media_assets WHERE id = ? AND user_id = ? LIMIT 1",
    )
    .bind(id, session.user.id)
    .first<{ id: string; r2_key: string; user_id: string }>();

  if (!row) {
    return NextResponse.json({ error: "Asset not found." }, { status: 404 });
  }

  try {
    const bucket = await getR2Bucket();
    await bucket.delete(row.r2_key);
  } catch {
    // Still clean up DB row if object was already removed from R2.
  }

  await db
    .prepare("DELETE FROM media_assets WHERE id = ? AND user_id = ?")
    .bind(id, session.user.id)
    .run();

  return NextResponse.json({ deleted: true, id });
}
