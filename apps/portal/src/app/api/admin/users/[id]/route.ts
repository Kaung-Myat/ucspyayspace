import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { syncSubdomainCache } from "@/lib/kv";
import { logAdminAudit } from "@/lib/admin-modules";

export const dynamic = "force-dynamic";

interface PatchBody {
  subdomainQuota?: number;
  role?: "student" | "admin";
  accountStatus?: "active" | "suspended";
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
    return NextResponse.json({ error: "Missing user id" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as PatchBody | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();
  const target = await db
    .prepare("SELECT id, email, role FROM users WHERE id = ? LIMIT 1")
    .bind(id)
    .first<{ id: string; email: string; role: string }>();

  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const updates: string[] = [];
  const binds: Array<string | number> = [];
  const details: Record<string, unknown> = { email: target.email };

  if (typeof body.subdomainQuota === "number") {
    const quota = Math.max(0, Math.min(50, Math.floor(body.subdomainQuota)));
    updates.push("subdomain_quota = ?");
    binds.push(quota);
    details.subdomainQuota = quota;
  }

  if (body.role === "student" || body.role === "admin") {
    updates.push("role = ?");
    binds.push(body.role);
    details.role = body.role;
  }

  if (body.accountStatus === "active" || body.accountStatus === "suspended") {
    updates.push("account_status = ?");
    binds.push(body.accountStatus);
    details.accountStatus = body.accountStatus;
  }

  if (updates.length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  await db
    .prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`)
    .bind(...binds, id)
    .run();

  // If account status changed, sync all owned subdomains in D1 + Edge KV immediately
  if (body.accountStatus === "suspended" || body.accountStatus === "active") {
    const newSubStatus =
      body.accountStatus === "suspended" ? "suspended" : "active";

    const ownedSubs = await db
      .prepare("SELECT id, subdomain, target_url, mode FROM subdomains WHERE user_id = ?")
      .bind(id)
      .all<{
        id: string;
        subdomain: string;
        target_url: string;
        mode?: string | null;
      }>()
      .catch(() =>
        db
          .prepare("SELECT id, subdomain, target_url FROM subdomains WHERE user_id = ?")
          .bind(id)
          .all<{
            id: string;
            subdomain: string;
            target_url: string;
            mode?: string | null;
          }>(),
      );

    await db
      .prepare("UPDATE subdomains SET status = ? WHERE user_id = ?")
      .bind(newSubStatus, id)
      .run();

    await Promise.all(
      (ownedSubs.results ?? []).map((s) =>
        syncSubdomainCache(s.subdomain, {
          target_url: s.target_url,
          status: newSubStatus,
          mode: s.mode === "builder" ? "builder" : "proxy",
        }),
      ),
    );
    details.syncedSubdomains = (ownedSubs.results ?? []).length;
  }

  await logAdminAudit({
    actorUserId: session.user.id,
    actorEmail: session.user.email ?? "admin",
    action: "user.update",
    targetType: "user",
    targetId: id,
    details,
  });

  return NextResponse.json({ ok: true, id, ...details });
}
