import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getR2Bucket } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const key = request.nextUrl.searchParams.get("key") ?? "";
  const inline = request.nextUrl.searchParams.get("inline") === "1";
  const allowedPrefix = `mail-attachments/${session.user.id}/`;

  if (!key || !key.startsWith(allowedPrefix) || key.includes("..")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const bucket = await getR2Bucket();
  const obj = await bucket.get(key);
  if (!obj) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const filename = key.split("/").pop() || "attachment";
  const contentType =
    obj.httpMetadata?.contentType || "application/octet-stream";

  const dispositionType = inline ? "inline" : "attachment";

  return new NextResponse(obj.body as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `${dispositionType}; filename="${filename.replace(/["\r\n]/g, "_")}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
