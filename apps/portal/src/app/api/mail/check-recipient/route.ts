import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRootDomain } from "@/lib/env";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type RecipientCheckStatus =
  | "invalid_format"
  | "available"
  | "not_found"
  | "suspended"
  | "valid_domain"
  | "invalid_domain"
  | "unknown";

async function checkDomainMx(domain: string): Promise<boolean | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`,
      {
        headers: { Accept: "application/dns-json" },
        signal: controller.signal,
      },
    );
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ type?: number; data?: string }>;
    };

    if (data.Status === 3) {
      // NXDOMAIN
      return false;
    }

    const mxAnswers = (data.Answer ?? []).filter((a) => a.type === 15);
    return mxAnswers.length > 0;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const email = (request.nextUrl.searchParams.get("email") ?? "")
    .trim()
    .toLowerCase();

  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      {
        email,
        status: "invalid_format" as RecipientCheckStatus,
        label: "Enter a valid email address",
        isInternal: false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const atIdx = email.indexOf("@");
  const localPart = email.slice(0, atIdx);
  const domain = email.slice(atIdx + 1);
  const rootDomain = await getRootDomain();

  // Internal @ucspyay.space check against live D1 subdomains table
  if (domain === rootDomain) {
    const db = await getDb();
    const row = await db
      .prepare(
        `SELECT subdomain, status
         FROM subdomains
         WHERE lower(subdomain) = ?
         LIMIT 1`,
      )
      .bind(localPart)
      .first<{ subdomain: string; status: string | null }>();

    if (!row) {
      return NextResponse.json(
        {
          email,
          status: "not_found" as RecipientCheckStatus,
          label: `No @${rootDomain} mailbox found`,
          isInternal: true,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    if (row.status === "suspended") {
      return NextResponse.json(
        {
          email,
          status: "suspended" as RecipientCheckStatus,
          label: "This student mailbox is suspended",
          isInternal: true,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        email,
        status: "available" as RecipientCheckStatus,
        label: `Verified @${rootDomain} student mailbox`,
        isInternal: true,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // External domain (@gmail.com, @outlook.com, custom domains) MX check via Cloudflare DoH
  const hasMx = await checkDomainMx(domain);
  if (hasMx === true) {
    return NextResponse.json(
      {
        email,
        status: "valid_domain" as RecipientCheckStatus,
        label: `Valid email domain (${domain} accepts mail)`,
        isInternal: false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (hasMx === false) {
    return NextResponse.json(
      {
        email,
        status: "invalid_domain" as RecipientCheckStatus,
        label: `Domain "${domain}" cannot receive email (no MX records)`,
        isInternal: false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      email,
      status: "unknown" as RecipientCheckStatus,
      label: `Format looks valid (could not verify ${domain} MX)`,
      isInternal: false,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
