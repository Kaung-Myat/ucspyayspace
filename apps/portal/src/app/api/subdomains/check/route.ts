import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getRootDomain } from "@/lib/env";

const SUBDOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$/;

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("name") ?? "";
  const subdomain = raw.trim().toLowerCase();
  const rootDomain = await getRootDomain();

  if (!subdomain) {
    return NextResponse.json(
      {
        available: false,
        subdomain: "",
        fqdn: "",
        reason: "empty",
        message: "Enter a subdomain name to check availability.",
      },
      { status: 400 },
    );
  }

  if (subdomain.length < 3 || subdomain.length > 32) {
    return NextResponse.json({
      available: false,
      subdomain,
      fqdn: `${subdomain}.${rootDomain}`,
      reason: "invalid_length",
      message: "Must be between 3 and 32 characters.",
    });
  }

  if (!SUBDOMAIN_REGEX.test(subdomain) || subdomain.includes("--")) {
    return NextResponse.json({
      available: false,
      subdomain,
      fqdn: `${subdomain}.${rootDomain}`,
      reason: "invalid_format",
      message: "Use lowercase letters, numbers, and single hyphens only.",
    });
  }

  try {
    const db = await getDb();

    const reserved = await db
      .prepare("SELECT keyword, reason FROM reserved_keywords WHERE keyword = ? LIMIT 1")
      .bind(subdomain)
      .first<{ keyword: string; reason: string | null }>();

    if (reserved) {
      return NextResponse.json({
        available: false,
        subdomain,
        fqdn: `${subdomain}.${rootDomain}`,
        reason: "reserved",
        message: reserved.reason
          ? `Reserved (${reserved.reason}).`
          : "This subdomain is reserved.",
      });
    }

    const existing = await db
      .prepare("SELECT id FROM subdomains WHERE subdomain = ? LIMIT 1")
      .bind(subdomain)
      .first<{ id: string }>();

    if (existing) {
      return NextResponse.json({
        available: false,
        subdomain,
        fqdn: `${subdomain}.${rootDomain}`,
        reason: "taken",
        message: "Already claimed by another student.",
      });
    }

    return NextResponse.json({
      available: true,
      subdomain,
      fqdn: `${subdomain}.${rootDomain}`,
      message: "Available to claim.",
    });
  } catch (err) {
    console.error("[api/subdomains/check] D1 error:", err);
    return NextResponse.json(
      {
        available: false,
        subdomain,
        fqdn: `${subdomain}.${rootDomain}`,
        reason: "unavailable",
        message: "Database check is temporarily unavailable.",
      },
      { status: 503 },
    );
  }
}
