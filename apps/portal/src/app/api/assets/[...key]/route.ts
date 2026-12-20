import { NextResponse } from "next/server";
import { getR2Bucket, sanitizeR2Key } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const { key } = await context.params;
  const r2Key = sanitizeR2Key(key);
  if (!r2Key) {
    return NextResponse.json({ error: "Invalid asset path." }, { status: 400 });
  }

  try {
    const bucket = await getR2Bucket();
    const object = await bucket.get(r2Key);
    if (!object) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    const headers = new Headers();
    const contentType =
      object.httpMetadata?.contentType ?? "application/octet-stream";
    headers.set("Content-Type", contentType);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    headers.set("ETag", object.httpEtag);
    headers.set("X-Content-Type-Options", "nosniff");

    if (contentType === "application/pdf") {
      headers.set("Content-Disposition", 'inline; filename="resume.pdf"');
    }

    return new Response(object.body as unknown as BodyInit, {
      status: 200,
      headers,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Asset fetch failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
