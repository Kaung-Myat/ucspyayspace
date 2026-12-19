import { auth } from "@/lib/auth";
import { getRootDomain } from "@/lib/env";
import { getUserSubdomains } from "@/lib/subdomains";
import { SettingsManager } from "@/components/settings-manager";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [session, rootDomain] = await Promise.all([auth(), getRootDomain()]);
  const items = session?.user?.id
    ? await getUserSubdomains(session.user.id)
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Toggle maintenance mode, update origin URLs, manage showcase
          visibility, or set a custom HTTPS preview thumbnail.
        </p>
      </div>

      <SettingsManager initialItems={items} rootDomain={rootDomain} />
    </div>
  );
}
