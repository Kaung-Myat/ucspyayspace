import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ keyword: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { keyword } = await context.params;
  const normalized = decodeURIComponent(keyword).trim().toLowerCase();

  try {
    const db = await getDb();
    await db
      .prepare("DELETE FROM reserved_keywords WHERE keyword = ?")
      .bind(normalized)
      .run();

    return NextResponse.json({ ok: true, keyword: normalized });
  } catch (err) {
    console.error("[DELETE /api/admin/keywords/:keyword]", err);
    return NextResponse.json({ error: "Failed to delete keyword." }, { status: 500 });
  }
}
