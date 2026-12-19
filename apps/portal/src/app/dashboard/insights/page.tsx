import { auth } from "@/lib/auth";
import { getRootDomain } from "@/lib/env";
import { getUserAnalytics, getUserSubdomains } from "@/lib/subdomains";
import { InsightsView } from "@/components/insights-view";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const [session, rootDomain] = await Promise.all([auth(), getRootDomain()]);
  const items = session?.user?.id
    ? await getUserSubdomains(session.user.id)
    : [];
  const analytics = await getUserAnalytics(
    items.map((i) => i.subdomain),
    30,
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Insights
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Daily views, top referrers, and live origin health status across your
          subdomains.
        </p>
      </div>

      <InsightsView
        initialItems={items}
        series30={analytics.series}
        referrers={analytics.referrers}
        rootDomain={rootDomain}
      />
    </div>
  );
}
