import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  DAILY_OUTBOUND_LIMIT,
  getUserDailySentCount,
  getUserMailMessages,
} from "@/lib/mail";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ messages, migrationNeeded }, sentToday] = await Promise.all([
    getUserMailMessages(session.user.id),
    getUserDailySentCount(session.user.id),
  ]);

  return NextResponse.json(
    {
      messages,
      sentToday,
      dailyLimit: DAILY_OUTBOUND_LIMIT,
      migrationNeeded,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
