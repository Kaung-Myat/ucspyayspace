import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { logAdminAudit } from "@/lib/admin-modules";

export const dynamic = "force-dynamic";

interface PatchBody {
  active?: boolean;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as PatchBody | null;
  if (typeof body?.active !== "boolean") {
    return NextResponse.json(
      { error: "active boolean is required" },
      { status: 400 },
    );
  }

  const db = await getDb();
  const existing = await db
    .prepare("SELECT id, title FROM announcements WHERE id = ? LIMIT 1")
    .bind(id)
    .first<{ id: string; title: string }>();

  if (!existing) {
    return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
  }

  await db
    .prepare("UPDATE announcements SET active = ? WHERE id = ?")
    .bind(body.active ? 1 : 0, id)
    .run();

  await logAdminAudit({
    actorUserId: session.user.id,
    actorEmail: session.user.email ?? "admin",
    action: body.active ? "announcement.activate" : "announcement.deactivate",
    targetType: "announcement",
    targetId: id,
    details: { title: existing.title, active: body.active },
  });

  return NextResponse.json({ ok: true, id, active: body.active });
}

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
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db
    .prepare("SELECT id, title FROM announcements WHERE id = ? LIMIT 1")
    .bind(id)
    .first<{ id: string; title: string }>();

  if (!existing) {
    return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
  }

  await db.prepare("DELETE FROM announcements WHERE id = ?").bind(id).run();

  await logAdminAudit({
    actorUserId: session.user.id,
    actorEmail: session.user.email ?? "admin",
    action: "announcement.delete",
    targetType: "announcement",
    targetId: id,
    details: { title: existing.title },
  });

  return NextResponse.json({ ok: true, id });
}
