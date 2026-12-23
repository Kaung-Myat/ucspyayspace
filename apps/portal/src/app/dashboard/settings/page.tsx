import { auth } from "@/lib/auth";
import { getRootDomain } from "@/lib/env";
import { getUserSubdomains } from "@/lib/subdomains";
import { SettingsTabsClient } from "@/components/settings-tabs-client";

export const dynamic = "force-dynamic";

interface SettingsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const [session, rootDomain, params] = await Promise.all([
    auth(),
    getRootDomain(),
    searchParams,
  ]);
  const items = session?.user?.id
    ? await getUserSubdomains(session.user.id)
    : [];

  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const initialTab = rawTab === "connected-apps" ? "connected-apps" : "subdomains";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage your subdomains, showcase visibility, and connected OAuth
          applications.
        </p>
      </div>

      <SettingsTabsClient
        initialItems={items}
        rootDomain={rootDomain}
        initialTab={initialTab}
      />
    </div>
  );
}
