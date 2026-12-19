import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getReservedKeywords } from "@/lib/admin";

export const dynamic = "force-dynamic";

const KEYWORD_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const items = await getReservedKeywords();
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[GET /api/admin/keywords]", err);
    return NextResponse.json({ error: "Failed to load keywords." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const keyword =
    typeof body.keyword === "string" ? body.keyword.trim().toLowerCase() : "";
  const reason =
    typeof body.reason === "string" && body.reason.trim()
      ? body.reason.trim().slice(0, 120)
      : "Admin reserved";

  if (!KEYWORD_REGEX.test(keyword)) {
    return NextResponse.json(
      { error: "Keyword must be lowercase letters, numbers, or hyphens." },
      { status: 400 },
    );
  }

  try {
    const db = await getDb();
    await db
      .prepare(
        "INSERT INTO reserved_keywords (keyword, reason) VALUES (?, ?) ON CONFLICT(keyword) DO UPDATE SET reason = excluded.reason",
      )
      .bind(keyword, reason)
      .run();

    return NextResponse.json({ ok: true, keyword, reason }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/keywords]", err);
    return NextResponse.json({ error: "Failed to save keyword." }, { status: 500 });
  }
}
