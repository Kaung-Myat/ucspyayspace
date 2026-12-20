import { getEnv } from "./env";

const KV_CACHE_TTL_SECONDS = 3600;

export interface CachedSubdomainEntry {
  target_url: string;
  status: "active" | "maintenance" | "suspended";
  mode?: "proxy" | "builder";
}

function keyFor(subdomain: string): string {
  return `sub:${subdomain.toLowerCase()}`;
}

/**
 * Immediately update the edge-router KV cache entry so subdomain changes
 * propagate within seconds (matches `apps/edge-router` JSON shape).
 */
export async function syncSubdomainCache(
  subdomain: string,
  entry: CachedSubdomainEntry,
): Promise<void> {
  const env = await getEnv();
  if (!env.UCSPYAYSPACE_KV) return;
  await env.UCSPYAYSPACE_KV.put(keyFor(subdomain), JSON.stringify(entry), {
    expirationTtl: KV_CACHE_TTL_SECONDS,
  });
}

/**
 * Immediately purge a subdomain entry from KV cache (used on delete or reset).
 */
export async function invalidateSubdomainCache(subdomain: string): Promise<void> {
  const env = await getEnv();
  if (!env.UCSPYAYSPACE_KV) return;
  await env.UCSPYAYSPACE_KV.delete(keyFor(subdomain));
}
