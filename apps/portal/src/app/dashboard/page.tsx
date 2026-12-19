import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  Globe,
  Plus,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { getRootDomain } from "@/lib/env";
import {
  MAX_SUBDOMAINS_PER_USER,
  getUserAnalytics,
  getUserSubdomains,
} from "@/lib/subdomains";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [session, rootDomain] = await Promise.all([auth(), getRootDomain()]);
  const userId = session?.user?.id ?? "";
  const items = userId ? await getUserSubdomains(userId) : [];

  const subdomains = items.map((i) => i.subdomain);
  const analytics7 =
    subdomains.length > 0 ? await getUserAnalytics(subdomains, 7) : null;
  const series7 = analytics7?.series ?? [];

  const totalViews = items.reduce((sum, item) => sum + item.totalViews, 0);
  const views7d = series7.reduce((sum, p) => sum + p.views, 0);
  const healthyCount = items.filter(
    (i) => i.lastHealthStatus >= 200 && i.lastHealthStatus < 400,
  ).length;
  const showcaseListed = items.filter((i) => i.showInShowcase).length;
  const maxBar = Math.max(1, ...series7.map((p) => p.views));
  const topSite =
    items.length > 0
      ? [...items].sort((a, b) => b.totalViews - a.totalViews)[0]
      : null;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            Welcome, {session?.user?.name ?? "student"}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage your custom{" "}
            <code className="font-mono text-xs text-cyan-400">
              *.{rootDomain}
            </code>{" "}
            subdomains and monitor edge traffic.
          </p>
        </div>

        <Link
          href="/dashboard/subdomains"
          className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 px-3.5 py-2 text-xs font-medium text-zinc-950 transition hover:bg-cyan-300"
        >
          <Plus className="h-3.5 w-3.5" />
          Claim subdomain
        </Link>
      </div>

      {/* 4-card KPI strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Subdomains Quota</span>
            <Globe className="h-3.5 w-3.5 text-zinc-600" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-zinc-100">
            {items.length}
            <span className="text-sm font-normal text-zinc-500">
              {" "}
              / {MAX_SUBDOMAINS_PER_USER}
            </span>
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">
            {showcaseListed} listed in /showcase
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Total Views</span>
            <Eye className="h-3.5 w-3.5 text-zinc-600" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {totalViews.toLocaleString()}
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">
            Last 7d: {views7d.toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Healthy Origins</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-zinc-600" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-cyan-400">
            {healthyCount}
            <span className="text-sm font-normal text-zinc-500">
              {" "}
              / {items.length}
            </span>
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">
            {items.length === 0
              ? "No origins yet"
              : healthyCount === items.length
                ? "All responding 2xx/3xx"
                : "Needs attention"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>7-Day Trend</span>
            <Activity className="h-3.5 w-3.5 text-zinc-600" />
          </div>
          {series7.length === 0 ? (
            <p className="mt-3 font-mono text-xs text-zinc-500">No data yet</p>
          ) : (
            <div className="mt-2.5 flex h-10 items-end gap-1">
              {series7.map((pt) => (
                <div
                  key={pt.date}
                  title={`${pt.date}: ${pt.views} views`}
                  style={{
                    height: `${pt.views === 0 ? 12 : Math.max(20, Math.round((pt.views / maxBar) * 100))}%`,
                  }}
                  className={`flex-1 rounded-t transition ${
                    pt.views > 0 ? "bg-cyan-400/80" : "bg-zinc-800"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {topSite && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-gradient-to-r from-cyan-500/5 via-[#18181b]/80 to-[#18181b]/80 px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
              Top performing portfolio
            </p>
            <a
              href={`https://${topSite.subdomain}.${rootDomain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-zinc-100 hover:text-cyan-300"
            >
              {topSite.subdomain}.{rootDomain}
              <ArrowUpRight className="h-3.5 w-3.5 text-cyan-400" />
            </a>
          </div>
          <div className="flex items-center gap-5">
            <div className="text-right">
              <p className="font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {topSite.totalViews.toLocaleString()}
              </p>
              <p className="font-mono text-[10px] text-zinc-500">total views</p>
            </div>
            <Link
              href="/dashboard/insights"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-[#09090b] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
            >
              Full analytics
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-zinc-200">Your subdomains</h2>
          <Link
            href="/dashboard/insights"
            className="inline-flex items-center gap-1 text-xs text-zinc-400 transition hover:text-cyan-300"
          >
            View insights
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 bg-[#18181b]/40 px-6 py-12 text-center">
            <p className="text-sm text-zinc-300">No subdomains claimed yet.</p>
            <p className="mt-1 text-xs text-zinc-500">
              Point your Vercel, Netlify, GitHub Pages, or Cloudflare Pages
              portfolio to a custom subdomain.
            </p>
            <Link
              href="/dashboard/subdomains"
              className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#18181b] px-3.5 py-2 text-xs font-medium text-zinc-100 transition hover:border-cyan-500/50"
            >
              Start claim wizard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]/60">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://${item.subdomain}.${rootDomain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-sm font-medium text-cyan-400 hover:text-cyan-300"
                    >
                      {item.subdomain}.{rootDomain}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase ${
                        item.status === "active"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                          : item.status === "maintenance"
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                            : "border-red-500/30 bg-red-500/10 text-red-400"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">
                    → {item.targetUrl} · HTTP {item.lastHealthStatus || "—"}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <span className="font-mono tabular-nums text-zinc-400">
                    {item.totalViews.toLocaleString()} views
                  </span>
                  <Link
                    href="/dashboard/settings"
                    className="rounded border border-zinc-800 bg-[#09090b] px-2.5 py-1 text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
                  >
                    Manage
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
