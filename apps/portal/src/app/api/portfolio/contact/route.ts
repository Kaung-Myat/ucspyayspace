import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

interface ContactBody {
  subdomain?: string;
  name?: string;
  email?: string;
  message?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ContactBody;
    const subdomain = (body.subdomain ?? "").trim().toLowerCase();
    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim();
    const message = (body.message ?? "").trim();

    if (!name || name.length > 100) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }
    if (!email || !email.includes("@") || email.length > 160) {
      return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
    }
    if (!message || message.length < 5 || message.length > 2000) {
      return NextResponse.json(
        { error: "Message should be between 5 and 2000 characters." },
        { status: 400 },
      );
    }

    const db = await getDb();
    let portfolioId = subdomain || "unknown";
    if (subdomain) {
      const subName = subdomain.split(".")[0];
      const row = await db
        .prepare(
          `SELECT p.id FROM subdomains s
           JOIN portfolios p ON p.subdomain_id = s.id
           WHERE s.subdomain = ? LIMIT 1`,
        )
        .bind(subName)
        .first<{ id: string }>();
      if (row?.id) portfolioId = row.id;
    }

    try {
      await db
        .prepare(
          `INSERT INTO portfolio_messages (id, portfolio_id, subdomain, sender_name, sender_email, message)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          `msg-${crypto.randomUUID().slice(0, 10)}`,
          portfolioId,
          subdomain || "direct",
          name,
          email,
          message,
        )
        .run();
      return NextResponse.json({ ok: true, stored: true });
    } catch {
      // Migration 0003 may not be applied yet — let client fall back gracefully
      return NextResponse.json({ ok: true, stored: false, fallbackMailto: true });
    }
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
