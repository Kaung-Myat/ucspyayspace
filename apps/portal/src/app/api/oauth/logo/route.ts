import { NextResponse } from "next/server";
import { getR2Bucket } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = (searchParams.get("key") ?? "").trim();

  if (
    !key ||
    key.includes("..") ||
    key.includes("\\") ||
    !/^oauth-logos\/[a-zA-Z0-9_-]+-\d+\.(png|jpg|webp)$/.test(key)
  ) {
    return NextResponse.json({ error: "Invalid logo key." }, { status: 400 });
  }

  try {
    const bucket = await getR2Bucket();
    const object = await bucket.get(key);
    if (!object) {
      return NextResponse.json({ error: "Logo not found." }, { status: 404 });
    }

    const headers = new Headers();
    const contentType =
      object.httpMetadata?.contentType ??
      (key.endsWith(".png")
        ? "image/png"
        : key.endsWith(".webp")
          ? "image/webp"
          : "image/jpeg");
    headers.set("Content-Type", contentType);
    headers.set("Cache-Control", "public, max-age=86400");
    if (object.httpEtag) {
      headers.set("ETag", object.httpEtag);
    }

    return new Response(object.body as ReadableStream, {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error("[oauth/logo] read error:", err);
    return NextResponse.json({ error: "Failed to load logo." }, { status: 500 });
  }
}
