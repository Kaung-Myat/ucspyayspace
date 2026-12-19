import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { invalidateSubdomainCache, syncSubdomainCache } from "@/lib/kv";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const nextStatus = body.status;
  if (
    nextStatus !== "active" &&
    nextStatus !== "maintenance" &&
    nextStatus !== "suspended"
  ) {
    return NextResponse.json(
      { error: "Status must be 'active', 'maintenance', or 'suspended'." },
      { status: 400 },
    );
  }

  try {
    const db = await getDb();
    const existing = await db
      .prepare("SELECT id, subdomain, target_url FROM subdomains WHERE id = ? LIMIT 1")
      .bind(id)
      .first<{ id: string; subdomain: string; target_url: string }>();

    if (!existing) {
      return NextResponse.json({ error: "Subdomain not found." }, { status: 404 });
    }

    const now = Math.floor(Date.now() / 1000);
    await db
      .prepare("UPDATE subdomains SET status = ?, updated_at = ? WHERE id = ?")
      .bind(nextStatus, now, id)
      .run();

    // Immediate KV cache update so edge kill-switch takes effect in <1s
    await syncSubdomainCache(existing.subdomain, {
      target_url: existing.target_url,
      status: nextStatus,
    });

    return NextResponse.json({
      ok: true,
      id: existing.id,
      subdomain: existing.subdomain,
      status: nextStatus,
    });
  } catch (err) {
    console.error("[PATCH /api/admin/subdomains/:id]", err);
    return NextResponse.json(
      { error: "Failed to update subdomain status." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const db = await getDb();
    const existing = await db
      .prepare("SELECT id, subdomain FROM subdomains WHERE id = ? LIMIT 1")
      .bind(id)
      .first<{ id: string; subdomain: string }>();

    if (!existing) {
      return NextResponse.json({ error: "Subdomain not found." }, { status: 404 });
    }

    await db.prepare("DELETE FROM subdomains WHERE id = ?").bind(id).run();
    await invalidateSubdomainCache(existing.subdomain);

    return NextResponse.json({ ok: true, subdomain: existing.subdomain });
  } catch (err) {
    console.error("[DELETE /api/admin/subdomains/:id]", err);
    return NextResponse.json({ error: "Failed to delete subdomain." }, { status: 500 });
  }
}
