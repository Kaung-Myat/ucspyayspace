import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getR2Bucket } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    isRead?: boolean;
  } | null;

  if (typeof body?.isRead !== "boolean") {
    return NextResponse.json({ error: "isRead boolean required" }, { status: 400 });
  }

  const db = await getDb();
  const res = await db
    .prepare(
      "UPDATE mail_messages SET is_read = ? WHERE id = ? AND user_id = ?",
    )
    .bind(body.isRead ? 1 : 0, id, session.user.id)
    .run();

  if (!res.success) {
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id, isRead: body.isRead });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await getDb();

  const existing = await db
    .prepare(
      "SELECT id, r2_key FROM mail_messages WHERE id = ? AND user_id = ? LIMIT 1",
    )
    .bind(id, session.user.id)
    .first<{ id: string; r2_key: string | null }>();

  if (!existing) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  if (existing.r2_key) {
    try {
      const bucket = await getR2Bucket();
      await bucket.delete(existing.r2_key);
    } catch {
      // Non-blocking if R2 object already removed
    }
  }

  await db
    .prepare("DELETE FROM mail_messages WHERE id = ? AND user_id = ?")
    .bind(id, session.user.id)
    .run();

  return NextResponse.json({ ok: true, id });
}
