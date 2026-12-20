import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRootDomain } from "@/lib/env";
import { syncSubdomainCache } from "@/lib/kv";
import { isAllowedOriginUrl } from "@/lib/utils";
import {
  MAX_SUBDOMAINS_PER_USER,
  SUBDOMAIN_REGEX,
  getUserSubdomains,
  isValidOptionalHttpsUrl,
  normalizeTechStack,
  verifyOriginHealth,
  type SubdomainMode,
} from "@/lib/subdomains";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const items = await getUserSubdomains(session.user.id);
    return NextResponse.json({
      items,
      quota: {
        used: items.length,
        max: MAX_SUBDOMAINS_PER_USER,
      },
    });
  } catch (err) {
    console.error("[GET /api/subdomains]", err);
    return NextResponse.json({ error: "Failed to load subdomains." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const subdomain =
    typeof body.subdomain === "string"
      ? body.subdomain.trim().toLowerCase()
      : "";
  const mode: SubdomainMode = body.mode === "builder" ? "builder" : "proxy";
  const targetUrlRaw =
    typeof body.targetUrl === "string" ? body.targetUrl.trim() : "";
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 80)
      : subdomain;
  const academicYear =
    typeof body.academicYear === "string" && body.academicYear.trim()
      ? body.academicYear.trim().slice(0, 32)
      : null;
  const techStack = normalizeTechStack(body.techStack);
  const showInShowcase = body.showInShowcase === false ? 0 : 1;
  const thumbnailUrl =
    typeof body.thumbnailUrl === "string" && body.thumbnailUrl.trim()
      ? isValidOptionalHttpsUrl(body.thumbnailUrl)
        ? body.thumbnailUrl.trim()
        : null
      : null;

  if (
    typeof body.thumbnailUrl === "string" &&
    body.thumbnailUrl.trim() &&
    !thumbnailUrl
  ) {
    return NextResponse.json(
      { error: "Thumbnail URL must be a valid HTTPS URL." },
      { status: 400 },
    );
  }

  if (
    subdomain.length < 3 ||
    subdomain.length > 32 ||
    !SUBDOMAIN_REGEX.test(subdomain) ||
    subdomain.includes("--")
  ) {
    return NextResponse.json(
      {
        error:
          "Subdomain must be 3–32 characters using lowercase letters, numbers, and single hyphens.",
      },
      { status: 400 },
    );
  }

  if (mode === "proxy" && !isAllowedOriginUrl(targetUrlRaw)) {
    return NextResponse.json(
      {
        error:
          "Target URL must be HTTPS and hosted on *.vercel.app, *.netlify.app, *.github.io, or *.pages.dev.",
      },
      { status: 400 },
    );
  }

  try {
    const db = await getDb();

    // 1. Enforce per-student quota
    const existingForUser = await db
      .prepare("SELECT COUNT(*) AS cnt FROM subdomains WHERE user_id = ?")
      .bind(session.user.id)
      .first<{ cnt: number }>();

    if (Number(existingForUser?.cnt ?? 0) >= MAX_SUBDOMAINS_PER_USER) {
      return NextResponse.json(
        { error: `Quota reached (max ${MAX_SUBDOMAINS_PER_USER} subdomains per student).` },
        { status: 409 },
      );
    }

    // 2. Check reserved keywords
    const reserved = await db
      .prepare("SELECT reason FROM reserved_keywords WHERE keyword = ? LIMIT 1")
      .bind(subdomain)
      .first<{ reason: string | null }>();

    if (reserved) {
      return NextResponse.json(
        {
          error: reserved.reason
            ? `Subdomain is reserved (${reserved.reason}).`
            : "Subdomain is reserved.",
        },
        { status: 409 },
      );
    }

    // 3. Check uniqueness
    const taken = await db
      .prepare("SELECT id FROM subdomains WHERE subdomain = ? LIMIT 1")
      .bind(subdomain)
      .first<{ id: string }>();

    if (taken) {
      return NextResponse.json(
        { error: "This subdomain is already claimed." },
        { status: 409 },
      );
    }

    // 4. For proxy mode, verify live origin health; builder mode skips ping check
    const effectiveTargetUrl =
      mode === "builder"
        ? `https://builder.internal/${subdomain}`
        : targetUrlRaw;

    let healthStatus = 200;
    if (mode === "proxy") {
      const health = await verifyOriginHealth(targetUrlRaw);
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
      healthStatus = health.status;
    }

    const id = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);

    await db
      .prepare(
        `INSERT INTO subdomains (
           id, subdomain, target_url, mode, user_id, title, academic_year,
           tech_stack, thumbnail_url, show_in_showcase, status,
           last_health_status, last_checked_at, total_views, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, 0, ?, ?)`,
      )
      .bind(
        id,
        subdomain,
        effectiveTargetUrl,
        mode,
        session.user.id,
        title,
        academicYear,
        JSON.stringify(techStack),
        thumbnailUrl,
        showInShowcase,
        healthStatus,
        now,
        now,
        now,
      )
      .run();

    // 5. Immediately sync KV cache so edge-router picks it up in <1s
    await syncSubdomainCache(subdomain, {
      target_url: effectiveTargetUrl,
      status: "active",
      mode,
    });

    const rootDomain = await getRootDomain();
    return NextResponse.json(
      {
        id,
        subdomain,
        mode,
        fqdn: `${subdomain}.${rootDomain}`,
        targetUrl: effectiveTargetUrl,
        status: "active",
        lastHealthStatus: healthStatus,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[POST /api/subdomains]", err);
    return NextResponse.json({ error: "Failed to claim subdomain." }, { status: 500 });
  }
}
