import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { logAdminAudit } from "@/lib/admin-modules";

export const dynamic = "force-dynamic";

interface CreateBody {
  title?: string;
  body?: string;
  level?: "info" | "warning" | "success";
  expiresAt?: number | null;
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const input = (await request.json().catch(() => null)) as CreateBody | null;
  const title = input?.title?.trim() ?? "";
  const body = input?.body?.trim() ?? "";
  const level: "info" | "warning" | "success" =
    input?.level === "warning" || input?.level === "success"
      ? input.level
      : "info";

  if (!title || !body) {
    return NextResponse.json(
      { error: "Title and message body are required" },
      { status: 400 },
    );
  }

  const expiresAt =
    typeof input?.expiresAt === "number" && Number.isFinite(input.expiresAt)
      ? Math.floor(input.expiresAt)
      : null;

  const id = crypto.randomUUID();
  const nowSec = Math.floor(Date.now() / 1000);
  const createdByEmail = session.user.email ?? "admin";

  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO announcements
       (id, title, body, level, active, created_by_email, created_at, expires_at)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
    )
    .bind(id, title, body, level, createdByEmail, nowSec, expiresAt)
    .run();

  await logAdminAudit({
    actorUserId: session.user.id,
    actorEmail: createdByEmail,
    action: "announcement.create",
    targetType: "announcement",
    targetId: id,
    details: { title, level, expiresAt },
  });

  return NextResponse.json({
    ok: true,
    item: {
      id,
      title,
      body,
      level,
      active: true,
      createdByEmail,
      createdAt: nowSec,
      expiresAt,
    },
  });
}
