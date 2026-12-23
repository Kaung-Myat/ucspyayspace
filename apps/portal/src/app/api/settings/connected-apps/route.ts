import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listUserConnectedApps } from "@/lib/oauth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await listUserConnectedApps(session.user.id);
  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
