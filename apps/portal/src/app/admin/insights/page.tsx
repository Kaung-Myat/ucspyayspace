import { getAdminInsights } from "@/lib/admin-modules";
import { getRootDomain } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function AdminInsightsPage() {
  const [data, rootDomain] = await Promise.all([
    getAdminInsights(),
    getRootDomain(),
  ]);

  const totalModes = Math.max(1, data.proxyCount + data.builderCount);
  const proxyPct = Math.round((data.proxyCount / totalModes) * 100);
  const builderPct = 100 - proxyPct;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Platform & User Insights
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Signup growth, mode adoption, hosting breakdown, and portfolio engagement
          for <code className="font-mono text-xs text-cyan-400">*.{rootDomain}</code>.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">New Users (7d / 30d)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-zinc-100">
            {data.newUsers7d}{" "}
            <span className="text-sm text-zinc-500">/ {data.newUsers30d}</span>
          </p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">New Subdomains (7d / 30d)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-cyan-400">
            {data.newSubdomains7d}{" "}
            <span className="text-sm text-zinc-500">/ {data.newSubdomains30d}</span>
          </p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">Published Portfolios</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400">
            {data.publishedPortfolios}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">Draft-only Portfolios</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-300">
            {data.draftOnlyPortfolios}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Mode Split (PROXY vs BUILDER)
          </h2>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-zinc-900">
            <div className="flex h-full">
              <div
                style={{ width: `${proxyPct}%` }}
                className="bg-cyan-400 transition-all"
              />
              <div
                style={{ width: `${builderPct}%` }}
                className="bg-emerald-400 transition-all"
              />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-zinc-800 bg-[#09090b] p-3">
              <p className="font-mono text-cyan-400">PROXY ({proxyPct}%)</p>
              <p className="mt-1 font-mono text-xl font-semibold text-zinc-100">
                {data.proxyCount}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#09090b] p-3">
              <p className="font-mono text-emerald-400">
                BUILDER ({builderPct}%)
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-zinc-100">
                {data.builderCount}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Hosting Origin Breakdown
          </h2>
          <div className="mt-4 space-y-3 text-xs">
            {data.hostBreakdown.length === 0 ? (
              <p className="text-zinc-500">No subdomains recorded yet.</p>
            ) : (
              data.hostBreakdown.map((h) => (
                <div key={h.label} className="space-y-1">
                  <div className="flex justify-between font-mono">
                    <span className="text-zinc-200">{h.label}</span>
                    <span className="text-zinc-400">
                      {h.count} ({h.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      style={{ width: `${h.pct}%` }}
                      className="h-full rounded-full bg-cyan-400"
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Top Portfolios by Views
          </h2>
          <div className="mt-4 divide-y divide-zinc-800 text-xs">
            {data.topPortfolios.length === 0 ? (
              <p className="py-4 text-zinc-500">No portfolios yet.</p>
            ) : (
              data.topPortfolios.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-cyan-400">
                      {p.subdomain}.{rootDomain}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">
                      {p.ownerEmail} · {p.mode.toUpperCase()}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-zinc-100">
                    {p.totalViews.toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Zero-View Subdomains ({data.zeroViewSubdomains.length})
          </h2>
          <div className="mt-4 divide-y divide-zinc-800 text-xs">
            {data.zeroViewSubdomains.length === 0 ? (
              <p className="py-4 text-zinc-500">
                Every claimed subdomain has at least 1 view.
              </p>
            ) : (
              data.zeroViewSubdomains.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-zinc-200">
                      {p.subdomain}.{rootDomain}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">
                      {p.ownerEmail} · {p.mode.toUpperCase()}
                    </p>
                  </div>
                  <span className="rounded border border-zinc-700 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                    0 views
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
