import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { syncSubdomainCache } from "@/lib/kv";
import { logAdminAudit } from "@/lib/admin-modules";

export const dynamic = "force-dynamic";

interface OpsBody {
  action: "toggle_featured" | "sync_kv" | "health_check";
  featured?: boolean;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing subdomain id" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as OpsBody | null;
  if (!body?.action) {
    return NextResponse.json({ error: "Missing action" }, { status: 400 });
  }

  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT id, subdomain, target_url, mode, status
       FROM subdomains
       WHERE id = ?
       LIMIT 1`,
    )
    .bind(id)
    .first<{
      id: string;
      subdomain: string;
      target_url: string;
      mode?: string | null;
      status: string | null;
    }>()
    .catch(() =>
      db
        .prepare(
          `SELECT id, subdomain, target_url, status
           FROM subdomains
           WHERE id = ?
           LIMIT 1`,
        )
        .bind(id)
        .first<{
          id: string;
          subdomain: string;
          target_url: string;
          mode?: string | null;
          status: string | null;
        }>(),
    );

  if (!row) {
    return NextResponse.json({ error: "Subdomain not found" }, { status: 404 });
  }

  const mode: "proxy" | "builder" = row.mode === "builder" ? "builder" : "proxy";
  const status: "active" | "maintenance" | "suspended" =
    row.status === "maintenance" || row.status === "suspended"
      ? row.status
      : "active";

  if (body.action === "toggle_featured") {
    const nextFeatured = Boolean(body.featured);
    await db
      .prepare("UPDATE subdomains SET featured = ? WHERE id = ?")
      .bind(nextFeatured ? 1 : 0, id)
      .run();

    await logAdminAudit({
      actorUserId: session.user.id,
      actorEmail: session.user.email ?? "admin",
      action: nextFeatured ? "subdomain.feature" : "subdomain.unfeature",
      targetType: "subdomain",
      targetId: id,
      details: { subdomain: row.subdomain, featured: nextFeatured },
    });

    return NextResponse.json({ ok: true, id, featured: nextFeatured });
  }

  if (body.action === "sync_kv") {
    await syncSubdomainCache(row.subdomain, {
      target_url: row.target_url,
      status,
      mode,
    });

    await logAdminAudit({
      actorUserId: session.user.id,
      actorEmail: session.user.email ?? "admin",
      action: "subdomain.sync_kv",
      targetType: "subdomain",
      targetId: id,
      details: { subdomain: row.subdomain, status, mode },
    });

    return NextResponse.json({ ok: true, id, synced: true });
  }

  if (body.action === "health_check") {
    const nowSec = Math.floor(Date.now() / 1000);
    let httpStatus = 200;

    if (mode === "proxy" && /^https?:\/\//i.test(row.target_url)) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(row.target_url, {
          method: "HEAD",
          redirect: "follow",
          signal: controller.signal,
        }).catch(() =>
          fetch(row.target_url, {
            method: "GET",
            redirect: "follow",
            signal: controller.signal,
          }),
        );
        clearTimeout(timer);
        httpStatus = res.status;
      } catch {
        httpStatus = 0;
      }
    }

    await db
      .prepare(
        "UPDATE subdomains SET last_health_status = ?, last_checked_at = ? WHERE id = ?",
      )
      .bind(httpStatus, nowSec, id)
      .run();

    await logAdminAudit({
      actorUserId: session.user.id,
      actorEmail: session.user.email ?? "admin",
      action: "subdomain.health_check",
      targetType: "subdomain",
      targetId: id,
      details: { subdomain: row.subdomain, httpStatus },
    });

    return NextResponse.json({
      ok: true,
      id,
      lastHealthStatus: httpStatus,
      lastCheckedAt: nowSec,
    });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
