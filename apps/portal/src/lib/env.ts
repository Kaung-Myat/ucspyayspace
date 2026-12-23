import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { PortalEnv } from "@/types/cloudflare";

/**
 * Safely read Cloudflare Workers runtime bindings via OpenNext context,
 * falling back to `process.env` during local Node checks or builds.
 */
export async function getEnv(): Promise<Partial<PortalEnv>> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return env as unknown as Partial<PortalEnv>;
  } catch {
    return {
      ROOT_DOMAIN: process.env.ROOT_DOMAIN,
      ADMIN_HOST: process.env.ADMIN_HOST,
      ADMIN_EMAIL: process.env.ADMIN_EMAIL,
      AUTH_SECRET: process.env.AUTH_SECRET,
      AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST,
      AUTH_GOOGLE_ID: process.env.AUTH_GOOGLE_ID,
      AUTH_GOOGLE_SECRET: process.env.AUTH_GOOGLE_SECRET,
      AUTH_GITHUB_ID: process.env.AUTH_GITHUB_ID,
      AUTH_GITHUB_SECRET: process.env.AUTH_GITHUB_SECRET,
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
      GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
      GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
    };
  }
}

export async function getResendApiKey(): Promise<string | null> {
  const env = await getEnv();
  const key = (env.RESEND_API_KEY ?? process.env.RESEND_API_KEY ?? "").trim();
  return key.length > 0 ? key : null;
}

export async function getRootDomain(): Promise<string> {
  const env = await getEnv();
  return (env.ROOT_DOMAIN ?? process.env.ROOT_DOMAIN ?? "localhost:3000")
    .trim()
    .toLowerCase();
}

export async function getAdminHost(): Promise<string> {
  const env = await getEnv();
  return (
    env.ADMIN_HOST ??
    process.env.ADMIN_HOST ??
    "admin.ucspyay.space"
  )
    .trim()
    .toLowerCase();
}

export async function getAdminEmail(): Promise<string | null> {
  const env = await getEnv();
  const email = (env.ADMIN_EMAIL ?? process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  return email.length > 0 ? email : null;
}

export function stripPort(hostHeader: string | null): string {
  if (!hostHeader) return "";
  const cleaned = hostHeader.trim().toLowerCase();
  const colonIdx = cleaned.indexOf(":");
  return colonIdx === -1 ? cleaned : cleaned.slice(0, colonIdx);
}
