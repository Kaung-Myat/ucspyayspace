/**
 * Automated live-site preview thumbnail URL (no R2 bucket required).
 */
export function getThumbnailUrl(
  targetUrl: string,
  customThumbnailUrl?: string | null,
): string {
  if (customThumbnailUrl && customThumbnailUrl.startsWith("https://")) {
    return customThumbnailUrl;
  }
  return `https://s0.wp.com/mshots/v1/${encodeURIComponent(targetUrl)}?w=800`;
}

export function formatSubdomain(subdomain: string, rootDomain: string): string {
  return `${subdomain}.${rootDomain}`;
}

export const ALLOWED_ORIGIN_SUFFIXES = [
  ".vercel.app",
  ".netlify.app",
  ".github.io",
  ".pages.dev",
] as const;

export function isAllowedOriginUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_ORIGIN_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}
