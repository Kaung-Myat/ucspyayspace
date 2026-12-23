import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  createOAuthClient,
  getOAuthIssuer,
  isMigrationMissingError,
  listUserOAuthClients,
  normalizeRedirectUriList,
} from "@/lib/oauth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ clients, migrationNeeded, upgradeMigrationNeeded }, issuer] =
    await Promise.all([
      listUserOAuthClients(session.user.id),
      getOAuthIssuer(),
    ]);

  return NextResponse.json(
    { clients, migrationNeeded, upgradeMigrationNeeded, issuer },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    name?: string;
    description?: string;
    homepageUrl?: string;
    redirectUris?: string | string[];
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const name = (body.name ?? "").trim();
  if (name.length < 2 || name.length > 60) {
    return NextResponse.json(
      { error: "App name must be between 2 and 60 characters." },
      { status: 400 },
    );
  }

  let redirectUris: string[];
  try {
    redirectUris = normalizeRedirectUriList(body.redirectUris);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid redirect URI." },
      { status: 400 },
    );
  }

  if (redirectUris.length === 0) {
    return NextResponse.json(
      { error: "Please provide at least one valid callback / redirect URI." },
      { status: 400 },
    );
  }

  if (redirectUris.length > 10) {
    return NextResponse.json(
      { error: "Maximum 10 redirect URIs per app." },
      { status: 400 },
    );
  }

  const homepageUrl = (body.homepageUrl ?? "").trim();
  if (homepageUrl) {
    try {
      const parsed = new URL(homepageUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("invalid protocol");
      }
    } catch {
      return NextResponse.json(
        { error: "Homepage URL must start with https:// or http://" },
        { status: 400 },
      );
    }
  }

  try {
    const result = await createOAuthClient({
      ownerUserId: session.user.id,
      name,
      description: body.description?.trim() || null,
      homepageUrl: homepageUrl || null,
      redirectUris,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (isMigrationMissingError(err)) {
      return NextResponse.json(
        { error: "OAuth tables not migrated yet. Run 0007_oauth_provider.sql first." },
        { status: 503 },
      );
    }
    console.error("[developers/apps] create error:", err);
    return NextResponse.json({ error: "Failed to create OAuth app." }, { status: 500 });
  }
}
