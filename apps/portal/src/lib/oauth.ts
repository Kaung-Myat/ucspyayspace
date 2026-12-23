import { getDb } from "./db";
import { getEnv, getRootDomain } from "./env";

export const SUPPORTED_SCOPES = ["openid", "profile", "email"] as const;
export type OAuthScope = (typeof SUPPORTED_SCOPES)[number];

export const AUTH_CODE_TTL_SECONDS = 300; // 5 minutes
export const ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hour
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 3600; // 30 days
export const ID_TOKEN_TTL_SECONDS = 3600; // 1 hour

const JWKS_KV_KEY = "oauth:rsa_keypair:v1";

export interface OAuthClientUsageStats {
  totalSignIns: number;
  uniqueUsers: number;
  lastUsedAt: number | null;
}

export interface OAuthClientRow {
  id: string;
  owner_user_id: string;
  client_id: string;
  client_secret_hash: string;
  client_secret_prefix: string;
  name: string;
  description: string | null;
  homepage_url: string | null;
  logo_url?: string | null;
  redirect_uris_json: string;
  is_active: number;
  created_at: number;
  updated_at: number;
}

export interface PublicOAuthClient {
  id: string;
  owner_user_id: string;
  client_id: string;
  client_secret_prefix: string;
  name: string;
  description: string | null;
  homepage_url: string | null;
  logo_url: string | null;
  redirect_uris: string[];
  is_active: boolean;
  created_at: number;
  updated_at: number;
  usage: OAuthClientUsageStats;
}

export interface ConnectedAppItem {
  client_id: string;
  name: string;
  description: string | null;
  homepage_url: string | null;
  logo_url: string | null;
  scopes: string[];
  granted_at: number;
}

type ExtendedJwk = JsonWebKey & { kid?: string };

interface StoredKeyPair {
  kid: string;
  publicJwk: ExtendedJwk;
  privateJwk: ExtendedJwk;
  createdAt: number;
}

export function isMigrationMissingError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("no such table") || msg.includes("no such column");
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function stringToBase64Url(value: string): string {
  return bytesToBase64Url(new TextEncoder().encode(value));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToBase64Url(new Uint8Array(digest));
}

export function randomToken(prefix: string, byteLength = 24): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return `${prefix}${bytesToBase64Url(bytes)}`;
}

export async function getOAuthIssuer(): Promise<string> {
  const rootDomain = await getRootDomain();
  if (rootDomain.startsWith("localhost") || rootDomain.startsWith("127.0.0.1")) {
    return `http://${rootDomain}`;
  }
  return `https://${rootDomain}`;
}

export function parseRedirectUris(jsonStr: string): string[] {
  try {
    const parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((u): u is string => typeof u === "string" && u.length > 0);
  } catch {
    return [];
  }
}

export function normalizeRedirectUriList(input: unknown): string[] {
  const rawList: string[] = Array.isArray(input)
    ? input.filter((x): x is string => typeof x === "string")
    : typeof input === "string"
      ? input.split(/[\n,]+/)
      : [];

  const unique = new Set<string>();
  for (const raw of rawList) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error(`Invalid redirect URI: ${trimmed}`);
    }
    const isLocalhost =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol !== "https:" && !(isLocalhost && parsed.protocol === "http:")) {
      throw new Error(
        `Redirect URI must use https:// (or http://localhost): ${trimmed}`,
      );
    }
    if (parsed.hash) {
      throw new Error(`Redirect URI must not contain a fragment (#): ${trimmed}`);
    }
    unique.add(trimmed);
  }

  return Array.from(unique);
}

export function normalizeScopes(rawScope: string | null | undefined): string[] {
  const parts = (rawScope ?? "openid profile email")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const allowed = new Set<string>(SUPPORTED_SCOPES);
  const out = new Set<string>();
  for (const p of parts) {
    if (allowed.has(p)) out.add(p);
  }
  if (out.size === 0) {
    out.add("openid");
    out.add("profile");
    out.add("email");
  }
  return Array.from(out);
}

export function toPublicClient(
  row: OAuthClientRow,
  usage: OAuthClientUsageStats = { totalSignIns: 0, uniqueUsers: 0, lastUsedAt: null },
): PublicOAuthClient {
  return {
    id: row.id,
    owner_user_id: row.owner_user_id,
    client_id: row.client_id,
    client_secret_prefix: row.client_secret_prefix,
    name: row.name,
    description: row.description,
    homepage_url: row.homepage_url,
    logo_url: row.logo_url ?? null,
    redirect_uris: parseRedirectUris(row.redirect_uris_json),
    is_active: row.is_active === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
    usage,
  };
}

// Memory cache inside the Worker isolate to avoid re-reading KV on every request
let cachedKeyPair: StoredKeyPair | null = null;

async function getOrCreateSigningKeyPair(): Promise<StoredKeyPair> {
  if (cachedKeyPair) return cachedKeyPair;

  const env = await getEnv();
  const kv = env.UCSPYAYSPACE_KV;

  if (kv) {
    const raw = await kv.get(JWKS_KV_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as StoredKeyPair;
        if (parsed.kid && parsed.publicJwk && parsed.privateJwk) {
          cachedKeyPair = parsed;
          return parsed;
        }
      } catch {
        // Regenerate below if corrupted
      }
    }
  }

  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );

  const publicJwk = (await crypto.subtle.exportKey("jwk", keyPair.publicKey)) as JsonWebKey;
  const privateJwk = (await crypto.subtle.exportKey("jwk", keyPair.privateKey)) as JsonWebKey;
  const kid = `ucs-${bytesToHex(crypto.getRandomValues(new Uint8Array(6)))}`;

  const stored: StoredKeyPair = {
    kid,
    publicJwk: {
      ...publicJwk,
      kid,
      use: "sig",
      alg: "RS256",
    },
    privateJwk: {
      ...privateJwk,
      kid,
      use: "sig",
      alg: "RS256",
    },
    createdAt: Math.floor(Date.now() / 1000),
  };

  if (kv) {
    await kv.put(JWKS_KV_KEY, JSON.stringify(stored));
  }
  cachedKeyPair = stored;
  return stored;
}

export async function getPublicJwks(): Promise<{ keys: ExtendedJwk[] }> {
  const kp = await getOrCreateSigningKeyPair();
  return { keys: [kp.publicJwk] };
}

export async function signIdToken(payload: Record<string, unknown>): Promise<string> {
  const kp = await getOrCreateSigningKeyPair();
  const header = {
    alg: "RS256",
    typ: "JWT",
    kid: kp.kid,
  };

  const encodedHeader = stringToBase64Url(JSON.stringify(header));
  const encodedPayload = stringToBase64Url(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    kp.privateJwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );

  return `${signingInput}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

export async function getOAuthClientByClientId(
  clientId: string,
): Promise<OAuthClientRow | null> {
  const db = await getDb();
  try {
    const row = await db
      .prepare(
        `SELECT id, owner_user_id, client_id, client_secret_hash, client_secret_prefix,
                name, description, homepage_url, logo_url, redirect_uris_json, is_active, created_at, updated_at
         FROM oauth_clients
         WHERE client_id = ?
         LIMIT 1`,
      )
      .bind(clientId)
      .first<OAuthClientRow>();
    return row ?? null;
  } catch (err) {
    if (isMigrationMissingError(err)) {
      const row = await db
        .prepare(
          `SELECT id, owner_user_id, client_id, client_secret_hash, client_secret_prefix,
                  name, description, homepage_url, redirect_uris_json, is_active, created_at, updated_at
           FROM oauth_clients
           WHERE client_id = ?
           LIMIT 1`,
        )
        .bind(clientId)
        .first<OAuthClientRow>();
      return row ?? null;
    }
    throw err;
  }
}

export async function getUsageStatsForClients(
  clientIds: string[],
): Promise<Map<string, OAuthClientUsageStats>> {
  const map = new Map<string, OAuthClientUsageStats>();
  if (clientIds.length === 0) return map;

  try {
    const db = await getDb();
    const placeholders = clientIds.map(() => "?").join(", ");
    const res = await db
      .prepare(
        `SELECT client_id,
                COUNT(*) AS total_sign_ins,
                COUNT(DISTINCT user_id) AS unique_users,
                MAX(created_at) AS last_used_at
         FROM oauth_usage_events
         WHERE client_id IN (${placeholders})
           AND event_type IN ('authorize', 'token', 'refresh')
         GROUP BY client_id`,
      )
      .bind(...clientIds)
      .all<{
        client_id: string;
        total_sign_ins: number;
        unique_users: number;
        last_used_at: number | null;
      }>();

    for (const row of res.results ?? []) {
      map.set(row.client_id, {
        totalSignIns: Number(row.total_sign_ins ?? 0),
        uniqueUsers: Number(row.unique_users ?? 0),
        lastUsedAt: row.last_used_at ?? null,
      });
    }
  } catch {
    // Gracefully fall back if migration 0008 hasn't been applied yet
  }

  return map;
}

export async function listUserOAuthClients(
  userId: string,
): Promise<{
  clients: PublicOAuthClient[];
  migrationNeeded: boolean;
  upgradeMigrationNeeded: boolean;
}> {
  try {
    const db = await getDb();
    let upgradeMigrationNeeded = false;
    let rows: OAuthClientRow[] = [];

    try {
      const res = await db
        .prepare(
          `SELECT id, owner_user_id, client_id, client_secret_hash, client_secret_prefix,
                  name, description, homepage_url, logo_url, redirect_uris_json, is_active, created_at, updated_at
           FROM oauth_clients
           WHERE owner_user_id = ?
           ORDER BY created_at DESC`,
        )
        .bind(userId)
        .all<OAuthClientRow>();
      rows = res.results ?? [];
    } catch (err) {
      if (isMigrationMissingError(err)) {
        // Check whether base table exists (only logo_url missing)
        upgradeMigrationNeeded = true;
        const res = await db
          .prepare(
            `SELECT id, owner_user_id, client_id, client_secret_hash, client_secret_prefix,
                    name, description, homepage_url, redirect_uris_json, is_active, created_at, updated_at
             FROM oauth_clients
             WHERE owner_user_id = ?
             ORDER BY created_at DESC`,
          )
          .bind(userId)
          .all<OAuthClientRow>();
        rows = res.results ?? [];
      } else {
        throw err;
      }
    }

    const statsMap = await getUsageStatsForClients(rows.map((r) => r.client_id));
    return {
      clients: rows.map((row) => toPublicClient(row, statsMap.get(row.client_id))),
      migrationNeeded: false,
      upgradeMigrationNeeded,
    };
  } catch (err) {
    if (isMigrationMissingError(err)) {
      return { clients: [], migrationNeeded: true, upgradeMigrationNeeded: false };
    }
    throw err;
  }
}

export function validateRedirectUri(client: OAuthClientRow, redirectUri: string): boolean {
  const allowed = parseRedirectUris(client.redirect_uris_json);
  return allowed.includes(redirectUri);
}

export async function createOAuthClient(input: {
  ownerUserId: string;
  name: string;
  description?: string | null;
  homepageUrl?: string | null;
  redirectUris: string[];
}): Promise<{ client: PublicOAuthClient; clientSecret: string }> {
  const db = await getDb();
  const id = crypto.randomUUID();
  const clientId = randomToken("ucs_", 12);
  const clientSecret = randomToken("ucss_", 24);
  const secretHash = await sha256Hex(clientSecret);
  const secretPrefix = `${clientSecret.slice(0, 9)}...${clientSecret.slice(-4)}`;
  const now = Math.floor(Date.now() / 1000);

  await db
    .prepare(
      `INSERT INTO oauth_clients (
        id, owner_user_id, client_id, client_secret_hash, client_secret_prefix,
        name, description, homepage_url, redirect_uris_json, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    )
    .bind(
      id,
      input.ownerUserId,
      clientId,
      secretHash,
      secretPrefix,
      input.name.trim(),
      input.description?.trim() || null,
      input.homepageUrl?.trim() || null,
      JSON.stringify(input.redirectUris),
      now,
      now,
    )
    .run();

  return {
    client: {
      id,
      owner_user_id: input.ownerUserId,
      client_id: clientId,
      client_secret_prefix: secretPrefix,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      homepage_url: input.homepageUrl?.trim() || null,
      logo_url: null,
      redirect_uris: input.redirectUris,
      is_active: true,
      created_at: now,
      updated_at: now,
      usage: { totalSignIns: 0, uniqueUsers: 0, lastUsedAt: null },
    },
    clientSecret,
  };
}

export async function rotateOAuthClientSecret(
  id: string,
  ownerUserId: string,
): Promise<{ clientSecret: string; clientSecretPrefix: string } | null> {
  const db = await getDb();
  const existing = await db
    .prepare("SELECT id FROM oauth_clients WHERE id = ? AND owner_user_id = ? LIMIT 1")
    .bind(id, ownerUserId)
    .first<{ id: string }>();

  if (!existing) return null;

  const clientSecret = randomToken("ucss_", 24);
  const secretHash = await sha256Hex(clientSecret);
  const secretPrefix = `${clientSecret.slice(0, 9)}...${clientSecret.slice(-4)}`;
  const now = Math.floor(Date.now() / 1000);

  await db
    .prepare(
      "UPDATE oauth_clients SET client_secret_hash = ?, client_secret_prefix = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?",
    )
    .bind(secretHash, secretPrefix, now, id, ownerUserId)
    .run();

  return { clientSecret, clientSecretPrefix: secretPrefix };
}

export async function verifyPkce(
  codeVerifier: string | null | undefined,
  codeChallenge: string | null,
  codeChallengeMethod: string | null,
): Promise<boolean> {
  if (!codeChallenge) return true;
  if (!codeVerifier) return false;
  const method = (codeChallengeMethod ?? "plain").toUpperCase();
  if (method === "S256") {
    const computed = await sha256Base64Url(codeVerifier);
    return timingSafeEqual(computed, codeChallenge);
  }
  if (method === "PLAIN") {
    return timingSafeEqual(codeVerifier, codeChallenge);
  }
  return false;
}

export async function recordOAuthUsageEvent(input: {
  clientId: string;
  userId: string;
  eventType: "authorize" | "token" | "refresh" | "revoke";
}): Promise<void> {
  try {
    const db = await getDb();
    await db
      .prepare(
        "INSERT INTO oauth_usage_events (id, client_id, user_id, event_type, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(
        crypto.randomUUID(),
        input.clientId,
        input.userId,
        input.eventType,
        Math.floor(Date.now() / 1000),
      )
      .run();
  } catch {
    // Do not break auth flow if migration 0008 hasn't been applied yet
  }
}

export async function hasSufficientConsent(
  userId: string,
  clientId: string,
  requestedScopes: string[],
): Promise<boolean> {
  try {
    const db = await getDb();
    const row = await db
      .prepare(
        "SELECT scope FROM oauth_consents WHERE user_id = ? AND client_id = ? LIMIT 1",
      )
      .bind(userId, clientId)
      .first<{ scope: string }>();

    if (!row?.scope) return false;
    const granted = new Set(normalizeScopes(row.scope));
    return requestedScopes.every((s) => granted.has(s));
  } catch {
    return false;
  }
}

export async function listUserConnectedApps(
  userId: string,
): Promise<{ apps: ConnectedAppItem[]; migrationNeeded: boolean }> {
  try {
    const db = await getDb();
    let rows: Array<{
      client_id: string;
      scope: string;
      granted_at: number;
      name: string;
      description: string | null;
      homepage_url: string | null;
      logo_url?: string | null;
    }> = [];

    try {
      const res = await db
        .prepare(
          `SELECT c.client_id, c.scope, c.granted_at,
                  o.name, o.description, o.homepage_url, o.logo_url
           FROM oauth_consents c
           INNER JOIN oauth_clients o ON o.client_id = c.client_id
           WHERE c.user_id = ?
           ORDER BY c.granted_at DESC`,
        )
        .bind(userId)
        .all();
      rows = (res.results ?? []) as typeof rows;
    } catch (err) {
      if (isMigrationMissingError(err)) {
        const res = await db
          .prepare(
            `SELECT c.client_id, c.scope, c.granted_at,
                    o.name, o.description, o.homepage_url
             FROM oauth_consents c
             INNER JOIN oauth_clients o ON o.client_id = c.client_id
             WHERE c.user_id = ?
             ORDER BY c.granted_at DESC`,
          )
          .bind(userId)
          .all();
        rows = (res.results ?? []) as typeof rows;
      } else {
        throw err;
      }
    }

    return {
      apps: rows.map((r) => ({
        client_id: r.client_id,
        name: r.name,
        description: r.description,
        homepage_url: r.homepage_url,
        logo_url: r.logo_url ?? null,
        scopes: normalizeScopes(r.scope),
        granted_at: r.granted_at,
      })),
      migrationNeeded: false,
    };
  } catch (err) {
    if (isMigrationMissingError(err)) {
      return { apps: [], migrationNeeded: true };
    }
    throw err;
  }
}

export async function revokeUserAppConsent(
  userId: string,
  clientId: string,
): Promise<boolean> {
  const db = await getDb();
  const res = await db
    .prepare("DELETE FROM oauth_consents WHERE user_id = ? AND client_id = ?")
    .bind(userId, clientId)
    .run();

  // Invalidate active access tokens
  await db
    .prepare("DELETE FROM oauth_access_tokens WHERE user_id = ? AND client_id = ?")
    .bind(userId, clientId)
    .run();

  // Invalidate active refresh tokens if migration 0008 is applied
  try {
    await db
      .prepare(
        "UPDATE oauth_refresh_tokens SET revoked_at = ? WHERE user_id = ? AND client_id = ? AND revoked_at IS NULL",
      )
      .bind(Math.floor(Date.now() / 1000), userId, clientId)
      .run();
  } catch {
    // ignore if table missing
  }

  await recordOAuthUsageEvent({ clientId, userId, eventType: "revoke" });
  return (res.meta.changes ?? 0) > 0;
}

export async function createAuthorizationCode(input: {
  clientId: string;
  userId: string;
  redirectUri: string;
  scope: string;
  nonce?: string | null;
  codeChallenge?: string | null;
  codeChallengeMethod?: string | null;
}): Promise<string> {
  const db = await getDb();
  const code = randomToken("ucsc_", 24);
  const codeHash = await sha256Hex(code);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + AUTH_CODE_TTL_SECONDS;

  await db
    .prepare(
      `INSERT INTO oauth_codes (
        code_hash, client_id, user_id, redirect_uri, scope, nonce,
        code_challenge, code_challenge_method, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      codeHash,
      input.clientId,
      input.userId,
      input.redirectUri,
      input.scope,
      input.nonce ?? null,
      input.codeChallenge ?? null,
      input.codeChallengeMethod ?? null,
      expiresAt,
      now,
    )
    .run();

  // Upsert consent record for audit/visibility & remember consent
  await db
    .prepare(
      `INSERT INTO oauth_consents (id, user_id, client_id, scope, granted_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, client_id) DO UPDATE SET scope = excluded.scope, granted_at = excluded.granted_at`,
    )
    .bind(crypto.randomUUID(), input.userId, input.clientId, input.scope, now)
    .run();

  await recordOAuthUsageEvent({
    clientId: input.clientId,
    userId: input.userId,
    eventType: "authorize",
  });

  return code;
}

interface UserClaimsRow {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  github_username: string | null;
  role: string;
}

export async function buildOidcClaims(
  userId: string,
  scopes: string[],
): Promise<Record<string, unknown> | null> {
  const db = await getDb();
  const user = await db
    .prepare(
      "SELECT id, email, name, avatar_url, github_username, role FROM users WHERE id = ? LIMIT 1",
    )
    .bind(userId)
    .first<UserClaimsRow>();

  if (!user) return null;

  const claims: Record<string, unknown> = {
    sub: user.id,
  };

  let primarySubdomain: string | null = null;
  try {
    const subRow = await db
      .prepare(
        "SELECT subdomain FROM subdomains WHERE user_id = ? AND status = 'approved' ORDER BY created_at ASC LIMIT 1",
      )
      .bind(user.id)
      .first<{ subdomain: string }>();
    primarySubdomain = subRow?.subdomain ?? null;
  } catch {
    primarySubdomain = null;
  }

  if (scopes.includes("email")) {
    const rootDomain = await getRootDomain();
    claims.email = user.email;
    claims.email_verified = true;
    if (primarySubdomain) {
      claims.student_email = `${primarySubdomain}@${rootDomain}`;
    }
  }

  if (scopes.includes("profile")) {
    if (user.name) claims.name = user.name;
    if (user.avatar_url) claims.picture = user.avatar_url;
    claims.preferred_username =
      primarySubdomain ?? user.github_username ?? user.email.split("@")[0];
    claims.role = user.role;
    if (primarySubdomain) {
      claims.subdomain = primarySubdomain;
    }
  }

  return claims;
}

export async function createAccessToken(input: {
  clientId: string;
  userId: string;
  scope: string;
}): Promise<{ accessToken: string; expiresIn: number }> {
  const db = await getDb();
  const accessToken = randomToken("ucsa_", 32);
  const tokenHash = await sha256Hex(accessToken);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + ACCESS_TOKEN_TTL_SECONDS;

  await db
    .prepare(
      `INSERT INTO oauth_access_tokens (token_hash, client_id, user_id, scope, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(tokenHash, input.clientId, input.userId, input.scope, expiresAt, now)
    .run();

  return { accessToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
}

export async function createRefreshToken(input: {
  clientId: string;
  userId: string;
  scope: string;
}): Promise<string | null> {
  try {
    const db = await getDb();
    const refreshToken = randomToken("ucsr_", 32);
    const tokenHash = await sha256Hex(refreshToken);
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + REFRESH_TOKEN_TTL_SECONDS;

    await db
      .prepare(
        `INSERT INTO oauth_refresh_tokens (token_hash, client_id, user_id, scope, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(tokenHash, input.clientId, input.userId, input.scope, expiresAt, now)
      .run();

    return refreshToken;
  } catch {
    return null;
  }
}

export async function consumeRefreshToken(
  refreshToken: string,
  clientId: string,
): Promise<{ userId: string; scope: string } | null> {
  const db = await getDb();
  const tokenHash = await sha256Hex(refreshToken);
  const now = Math.floor(Date.now() / 1000);

  const row = await db
    .prepare(
      `SELECT token_hash, client_id, user_id, scope, expires_at, revoked_at
       FROM oauth_refresh_tokens
       WHERE token_hash = ?
       LIMIT 1`,
    )
    .bind(tokenHash)
    .first<{
      token_hash: string;
      client_id: string;
      user_id: string;
      scope: string;
      expires_at: number;
      revoked_at: number | null;
    }>();

  if (!row || row.client_id !== clientId) return null;
  if (row.revoked_at !== null || row.expires_at < now) return null;

  // Rotate: revoke the old refresh token
  await db
    .prepare(
      "UPDATE oauth_refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL",
    )
    .bind(now, tokenHash)
    .run();

  return { userId: row.user_id, scope: row.scope };
}

export async function revokeOAuthToken(
  token: string,
  clientId?: string,
): Promise<void> {
  const db = await getDb();
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);

  if (clientId) {
    await db
      .prepare("DELETE FROM oauth_access_tokens WHERE token_hash = ? AND client_id = ?")
      .bind(tokenHash, clientId)
      .run();
  } else {
    await db
      .prepare("DELETE FROM oauth_access_tokens WHERE token_hash = ?")
      .bind(tokenHash)
      .run();
  }

  try {
    if (clientId) {
      await db
        .prepare(
          "UPDATE oauth_refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND client_id = ? AND revoked_at IS NULL",
        )
        .bind(now, tokenHash, clientId)
        .run();
    } else {
      await db
        .prepare(
          "UPDATE oauth_refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL",
        )
        .bind(now, tokenHash)
        .run();
    }
  } catch {
    // ignore if migration 0008 hasn't been applied
  }
}

export async function getUserInfoFromAccessToken(
  token: string,
): Promise<Record<string, unknown> | null> {
  const db = await getDb();
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);

  const row = await db
    .prepare(
      "SELECT user_id, scope, expires_at FROM oauth_access_tokens WHERE token_hash = ? LIMIT 1",
    )
    .bind(tokenHash)
    .first<{ user_id: string; scope: string; expires_at: number }>();

  if (!row || row.expires_at < now) return null;

  const scopes = normalizeScopes(row.scope);
  return buildOidcClaims(row.user_id, scopes);
}
