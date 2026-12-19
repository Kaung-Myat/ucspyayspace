import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { invalidateSubdomainCache, syncSubdomainCache } from "@/lib/kv";
import { isAllowedOriginUrl } from "@/lib/utils";
import {
  getUserSubdomainById,
  isValidOptionalHttpsUrl,
  normalizeTechStack,
  verifyOriginHealth,
} from "@/lib/subdomains";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getUserSubdomainById(id, session.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Subdomain not found." }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  let nextTargetUrl = existing.targetUrl;
  let nextHealthStatus = existing.lastHealthStatus;
  let nextCheckedAt = existing.lastCheckedAt;

  if (typeof body.targetUrl === "string" && body.targetUrl.trim() !== existing.targetUrl) {
    const candidate = body.targetUrl.trim();
    if (!isAllowedOriginUrl(candidate)) {
      return NextResponse.json(
        {
          error:
            "Target URL must be HTTPS on *.vercel.app, *.netlify.app, *.github.io, or *.pages.dev.",
        },
        { status: 400 },
      );
    }

    const health = await verifyOriginHealth(candidate);
    if (!health.ok) {
      return NextResponse.json(
        {
          error:
            health.error ??
            `Target origin could not be verified (status ${health.status}).`,
        },
        { status: 422 },
      );
    }
    nextTargetUrl = candidate;
    nextHealthStatus = health.status;
    nextCheckedAt = Math.floor(Date.now() / 1000);
  }

  const nextTitle =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 80)
      : existing.title;

  const nextAcademicYear =
    body.academicYear === null
      ? null
      : typeof body.academicYear === "string"
        ? body.academicYear.trim().slice(0, 32) || null
        : existing.academicYear;

  const nextTechStack =
    body.techStack !== undefined
      ? normalizeTechStack(body.techStack)
      : existing.techStack;

  let nextThumbnailUrl = existing.thumbnailUrl;
  if (body.thumbnailUrl !== undefined) {
    if (body.thumbnailUrl === null || body.thumbnailUrl === "") {
      nextThumbnailUrl = null;
    } else if (isValidOptionalHttpsUrl(body.thumbnailUrl)) {
      nextThumbnailUrl = body.thumbnailUrl.trim();
    } else {
      return NextResponse.json(
        { error: "Thumbnail URL must be a valid HTTPS URL." },
        { status: 400 },
      );
    }
  }

  const nextShowInShowcase =
    typeof body.showInShowcase === "boolean"
      ? body.showInShowcase
        ? 1
        : 0
      : existing.showInShowcase
        ? 1
        : 0;

  let nextStatus = existing.status;
  if (body.status === "active" || body.status === "maintenance") {
    if (existing.status === "suspended") {
      return NextResponse.json(
        { error: "Suspended subdomains can only be restored by an administrator." },
        { status: 403 },
      );
    }
    nextStatus = body.status;
  }

  const now = Math.floor(Date.now() / 1000);

  try {
    const db = await getDb();
    await db
      .prepare(
        `UPDATE subdomains
         SET target_url = ?, title = ?, academic_year = ?, tech_stack = ?,
             thumbnail_url = ?, show_in_showcase = ?, status = ?,
             last_health_status = ?, last_checked_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      )
      .bind(
        nextTargetUrl,
        nextTitle,
        nextAcademicYear,
        JSON.stringify(nextTechStack),
        nextThumbnailUrl,
        nextShowInShowcase,
        nextStatus,
        nextHealthStatus,
        nextCheckedAt,
        now,
        id,
        session.user.id,
      )
      .run();

    // Immediately sync KV cache so edge-router reflects updates in <1s
    await syncSubdomainCache(existing.subdomain, {
      target_url: nextTargetUrl,
      status: nextStatus,
    });

    const updated = await getUserSubdomainById(id, session.user.id);
    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("[PATCH /api/subdomains/:id]", err);
    return NextResponse.json({ error: "Failed to update subdomain." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getUserSubdomainById(id, session.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Subdomain not found." }, { status: 404 });
  }

  try {
    const db = await getDb();
    await db
      .prepare("DELETE FROM subdomains WHERE id = ? AND user_id = ?")
      .bind(id, session.user.id)
      .run();

    await invalidateSubdomainCache(existing.subdomain);

    return NextResponse.json({ ok: true, subdomain: existing.subdomain });
  } catch (err) {
    console.error("[DELETE /api/subdomains/:id]", err);
    return NextResponse.json({ error: "Failed to delete subdomain." }, { status: 500 });
  }
}
