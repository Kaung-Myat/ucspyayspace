import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { revokeUserAppConsent } from "@/lib/oauth";

interface RouteContext {
  params: Promise<{ clientId: string }>;
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { clientId } = await params;
  const trimmed = clientId.trim();
  if (!trimmed) {
    return NextResponse.json({ error: "Missing clientId." }, { status: 400 });
  }

  try {
    await revokeUserAppConsent(session.user.id, trimmed);
    return NextResponse.json({ revoked: true });
  } catch (err) {
    console.error("[settings/connected-apps] revoke error:", err);
    return NextResponse.json(
      { error: "Failed to revoke application access." },
      { status: 500 },
    );
  }
}
