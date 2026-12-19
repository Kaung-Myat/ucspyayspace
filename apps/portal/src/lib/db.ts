import type { D1Database } from "@cloudflare/workers-types";
import { getEnv, getAdminEmail } from "./env";
import type { UserRole } from "@/types/next-auth";

export interface DbUser {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  github_username: string | null;
  role: UserRole;
  created_at: number;
}

export interface UpsertUserInput {
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
  githubUsername?: string | null;
}

export async function getDb(): Promise<D1Database> {
  const env = await getEnv();
  if (!env.DB) {
    throw new Error("Cloudflare D1 binding 'DB' is not available.");
  }
  return env.DB;
}

export async function getUserByEmail(email: string): Promise<DbUser | null> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  const row = await db
    .prepare(
      "SELECT id, email, name, avatar_url, github_username, role, created_at FROM users WHERE email = ? LIMIT 1",
    )
    .bind(normalized)
    .first<DbUser>();
  return row ?? null;
}

/**
 * Insert or update a user in D1 `users` table during OAuth sign-in.
 * Auto-assigns `role = 'admin'` when email matches `ADMIN_EMAIL`.
 */
export async function upsertUser(input: UpsertUserInput): Promise<DbUser> {
  const db = await getDb();
  const adminEmail = await getAdminEmail();
  const normalizedEmail = input.email.trim().toLowerCase();
  const isConfiguredAdmin = adminEmail !== null && normalizedEmail === adminEmail;

  const existing = await getUserByEmail(normalizedEmail);

  if (existing) {
    const nextRole: UserRole = isConfiguredAdmin ? "admin" : existing.role;
    const nextName = input.name ?? existing.name;
    const nextAvatar = input.avatarUrl ?? existing.avatar_url;
    const nextGithub = input.githubUsername ?? existing.github_username;

    await db
      .prepare(
        "UPDATE users SET name = ?, avatar_url = ?, github_username = ?, role = ? WHERE id = ?",
      )
      .bind(nextName, nextAvatar, nextGithub, nextRole, existing.id)
      .run();

    return {
      ...existing,
      name: nextName,
      avatar_url: nextAvatar,
      github_username: nextGithub,
      role: nextRole,
    };
  }

  const id = crypto.randomUUID();
  const role: UserRole = isConfiguredAdmin ? "admin" : "student";

  await db
    .prepare(
      "INSERT INTO users (id, email, name, avatar_url, github_username, role) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(
      id,
      normalizedEmail,
      input.name ?? null,
      input.avatarUrl ?? null,
      input.githubUsername ?? null,
      role,
    )
    .run();

  return {
    id,
    email: normalizedEmail,
    name: input.name ?? null,
    avatar_url: input.avatarUrl ?? null,
    github_username: input.githubUsername ?? null,
    role,
    created_at: Math.floor(Date.now() / 1000),
  };
}
