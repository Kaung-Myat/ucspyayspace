import { getRootDomain } from "@/lib/env";
import { getShowcaseOpsSubdomains } from "@/lib/admin-modules";
import { AdminShowcaseOps } from "@/components/admin-showcase-ops";

export const dynamic = "force-dynamic";

export default async function AdminShowcasePage() {
  const [{ rows, migrationNeeded }, rootDomain] = await Promise.all([
    getShowcaseOpsSubdomains(),
    getRootDomain(),
  ]);

  const featuredCount = rows.filter((r) => r.featured).length;
  const failingCount = rows.filter(
    (r) => r.lastHealthStatus < 200 || r.lastHealthStatus >= 400,
  ).length;
  const showcaseVisible = rows.filter((r) => r.showInShowcase).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          Showcase &amp; Edge Ops
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Pin featured portfolios, force Edge KV cache syncs, and run live origin health checks.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Featured
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-cyan-300">
            {featuredCount}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Public in Showcase
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-zinc-100">
            {showcaseVisible}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Unhealthy / Unchecked
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-rose-400">
            {failingCount}
          </p>
        </div>
      </div>

      <AdminShowcaseOps
        initialRows={rows}
        rootDomain={rootDomain}
        migrationNeeded={migrationNeeded}
      />
    </div>
  );
}
