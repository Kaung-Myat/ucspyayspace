import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  normalizeRedirectUriList,
  rotateOAuthClientSecret,
  toPublicClient,
  type OAuthClientRow,
} from "@/lib/oauth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  let body: {
    name?: string;
    description?: string;
    homepageUrl?: string;
    redirectUris?: string | string[];
    isActive?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db
    .prepare(
      `SELECT id, owner_user_id, client_id, client_secret_hash, client_secret_prefix,
              name, description, homepage_url, redirect_uris_json, is_active, created_at, updated_at
       FROM oauth_clients
       WHERE id = ? AND owner_user_id = ?
       LIMIT 1`,
    )
    .bind(id, session.user.id)
    .first<OAuthClientRow>();

  if (!existing) {
    return NextResponse.json({ error: "OAuth app not found." }, { status: 404 });
  }

  const nextName =
    typeof body.name === "string" ? body.name.trim() : existing.name;
  if (nextName.length < 2 || nextName.length > 60) {
    return NextResponse.json(
      { error: "App name must be between 2 and 60 characters." },
      { status: 400 },
    );
  }

  let nextRedirectJson = existing.redirect_uris_json;
  if (body.redirectUris !== undefined) {
    try {
      const normalized = normalizeRedirectUriList(body.redirectUris);
      if (normalized.length === 0) {
        return NextResponse.json(
          { error: "At least one valid redirect URI is required." },
          { status: 400 },
        );
      }
      if (normalized.length > 10) {
        return NextResponse.json(
          { error: "Maximum 10 redirect URIs per app." },
          { status: 400 },
        );
      }
      nextRedirectJson = JSON.stringify(normalized);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid redirect URI." },
        { status: 400 },
      );
    }
  }

  const nextDescription =
    body.description !== undefined
      ? body.description.trim() || null
      : existing.description;
  const nextHomepage =
    body.homepageUrl !== undefined
      ? body.homepageUrl.trim() || null
      : existing.homepage_url;
  const nextActive =
    typeof body.isActive === "boolean" ? (body.isActive ? 1 : 0) : existing.is_active;
  const now = Math.floor(Date.now() / 1000);

  await db
    .prepare(
      `UPDATE oauth_clients
       SET name = ?, description = ?, homepage_url = ?, redirect_uris_json = ?, is_active = ?, updated_at = ?
       WHERE id = ? AND owner_user_id = ?`,
    )
    .bind(
      nextName,
      nextDescription,
      nextHomepage,
      nextRedirectJson,
      nextActive,
      now,
      id,
      session.user.id,
    )
    .run();

  return NextResponse.json({
    client: toPublicClient({
      ...existing,
      name: nextName,
      description: nextDescription,
      homepage_url: nextHomepage,
      redirect_uris_json: nextRedirectJson,
      is_active: nextActive,
      updated_at: now,
    }),
  });
}

export async function POST(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const rotated = await rotateOAuthClientSecret(id, session.user.id);
  if (!rotated) {
    return NextResponse.json({ error: "OAuth app not found." }, { status: 404 });
  }

  return NextResponse.json(rotated);
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const db = await getDb();
  const res = await db
    .prepare("DELETE FROM oauth_clients WHERE id = ? AND owner_user_id = ?")
    .bind(id, session.user.id)
    .run();

  if (!res.meta.changes) {
    return NextResponse.json({ error: "OAuth app not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
