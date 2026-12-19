import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";
import { getAdminOverview } from "@/lib/admin";
import { getRootDomain } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [stats, rootDomain] = await Promise.all([
    getAdminOverview(),
    getRootDomain(),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            Command Center
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Platform metrics, origin health alerts, and kill-switch moderation
            for{" "}
            <code className="font-mono text-xs text-cyan-400">
              *.{rootDomain}
            </code>
            .
          </p>
        </div>

        <Link
          href="/admin/moderation"
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#18181b] px-3.5 py-2 text-xs font-medium text-zinc-100 transition hover:border-emerald-500/50 hover:text-emerald-300"
        >
          Open moderation
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">Total Students</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-zinc-100">
            {stats.totalStudents.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">Active Subdomains</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400">
            {stats.activeSubdomains.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">Total Views</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-cyan-400">
            {stats.totalViews.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-[#18181b] p-4">
          <p className="text-xs text-zinc-500">Suspended / Maint.</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-300">
            {stats.suspendedSubdomains} / {stats.maintenanceSubdomains}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {stats.failingOrigins.length > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
            <h2 className="text-sm font-semibold text-zinc-100">
              Failing origins ({stats.failingOrigins.length})
            </h2>
          </div>
          <span className="font-mono text-[11px] text-zinc-500">
            Cron check every 6h
          </span>
        </div>

        {stats.failingOrigins.length === 0 ? (
          <p className="mt-4 text-xs text-zinc-400">
            All active origins are returning healthy HTTP 2xx/3xx responses.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-zinc-800">
            {stats.failingOrigins.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-mono font-medium text-cyan-400">
                    {row.subdomain}.{rootDomain}
                  </p>
                  <p className="truncate font-mono text-[11px] text-zinc-500">
                    {row.targetUrl} · {row.ownerEmail}
                  </p>
                </div>
                <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 font-mono text-[11px] text-red-300">
                  HTTP {row.lastHealthStatus || "ERR"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
