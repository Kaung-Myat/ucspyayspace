import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserSubdomainById, verifyOriginHealth } from "@/lib/subdomains";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getUserSubdomainById(id, session.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Subdomain not found." }, { status: 404 });
  }

  const health = await verifyOriginHealth(existing.targetUrl);
  const checkedAt = Math.floor(Date.now() / 1000);
  const statusCode = health.status || 502;

  try {
    const db = await getDb();
    await db
      .prepare(
        "UPDATE subdomains SET last_health_status = ?, last_checked_at = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      )
      .bind(statusCode, checkedAt, checkedAt, id, session.user.id)
      .run();

    return NextResponse.json({
      ok: health.ok,
      status: statusCode,
      checkedAt,
      error: health.error ?? null,
    });
  } catch (err) {
    console.error("[POST /api/subdomains/:id/check]", err);
    return NextResponse.json({ error: "Failed to save health check." }, { status: 500 });
  }
}
