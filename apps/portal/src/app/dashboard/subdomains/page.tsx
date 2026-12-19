import { auth } from "@/lib/auth";
import { getRootDomain } from "@/lib/env";
import {
  MAX_SUBDOMAINS_PER_USER,
  getUserSubdomains,
} from "@/lib/subdomains";
import { SubdomainsManager } from "@/components/subdomains-manager";

export const dynamic = "force-dynamic";

interface SubdomainsPageProps {
  searchParams: Promise<{ claim?: string }>;
}

export default async function SubdomainsPage({
  searchParams,
}: SubdomainsPageProps) {
  const [session, rootDomain, params] = await Promise.all([
    auth(),
    getRootDomain(),
    searchParams,
  ]);
  const items = session?.user?.id
    ? await getUserSubdomains(session.user.id)
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Subdomains
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Claim and manage custom subdomains routed through Cloudflare Edge KV.
        </p>
      </div>

      <SubdomainsManager
        initialItems={items}
        rootDomain={rootDomain}
        maxQuota={MAX_SUBDOMAINS_PER_USER}
        initialClaim={params.claim ?? ""}
      />
    </div>
  );
}
