"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Globe,
  Layers,
  Loader2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import type { DailyAnalyticsPoint, SubdomainRecord } from "@/lib/subdomains";

interface InsightsViewProps {
  initialItems: SubdomainRecord[];
  series30: DailyAnalyticsPoint[];
  referrers: { referrer: string; views: number }[];
  rootDomain: string;
}

function formatShortDate(iso: string): string {
  // Expects YYYY-MM-DD
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[1]}/${parts[2]}`;
}

function formatRelativeCheck(unixSeconds: number | null | undefined): string {
  if (!unixSeconds) return "Not checked yet";
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function InsightsView({
  initialItems,
  series30,
  referrers,
  rootDomain,
}: InsightsViewProps) {
  const [items, setItems] = useState<SubdomainRecord[]>(initialItems);
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [checkFeedback, setCheckFeedback] = useState<
    Record<string, { ok: boolean; status: number; error?: string | null }>
  >({});

  const visibleSeries = useMemo(() => series30.slice(-range), [series30, range]);
  const prevSeries = useMemo(() => {
    if (range === 30) return [];
    const end = series30.length - range;
    const start = Math.max(0, end - range);
    return end > 0 ? series30.slice(start, end) : [];
  }, [series30, range]);

  const totalViews = items.reduce((sum, item) => sum + item.totalViews, 0);
  const rangeViews = visibleSeries.reduce((sum, d) => sum + d.views, 0);
  const prevViews = prevSeries.reduce((sum, d) => sum + d.views, 0);
  const deltaPct =
    prevSeries.length > 0 && prevViews > 0
      ? Math.round(((rangeViews - prevViews) / prevViews) * 100)
      : null;

  const avgPerDay =
    visibleSeries.length > 0
      ? Math.round((rangeViews / visibleSeries.length) * 10) / 10
      : 0;

  const peakDay = useMemo(() => {
    if (visibleSeries.length === 0) return null;
    return visibleSeries.reduce(
      (best, cur) => (cur.views > best.views ? cur : best),
      visibleSeries[0],
    );
  }, [visibleSeries]);

  const maxViews = Math.max(1, ...visibleSeries.map((d) => d.views));
  const totalReferrerViews = referrers.reduce((sum, r) => sum + r.views, 0);
  const healthyCount = items.filter(
    (i) => i.lastHealthStatus >= 200 && i.lastHealthStatus < 400,
  ).length;

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => b.totalViews - a.totalViews),
    [items],
  );

  // Build SVG area + line geometry (fixed viewBox 700x180 for crisp responsive scaling).
  const chartW = 700;
  const chartH = 180;
  const padTop = 18;
  const padBottom = 14;
  const innerH = chartH - padTop - padBottom;

  const chartPoints = useMemo(() => {
    if (visibleSeries.length === 0) return [];
    const step =
      visibleSeries.length > 1 ? chartW / (visibleSeries.length - 1) : chartW / 2;
    return visibleSeries.map((d, idx) => ({
      ...d,
      x: visibleSeries.length > 1 ? idx * step : chartW / 2,
      y: padTop + innerH - (d.views / maxViews) * innerH,
    }));
  }, [visibleSeries, maxViews, innerH]);

  const linePath =
    chartPoints.length > 1
      ? chartPoints
          .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(" ")
      : "";

  const areaPath =
    chartPoints.length > 1
      ? `${linePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${chartH - padBottom} L ${chartPoints[0].x.toFixed(1)} ${chartH - padBottom} Z`
      : "";

  const hoveredPoint =
    hoveredIdx !== null && chartPoints[hoveredIdx]
      ? chartPoints[hoveredIdx]
      : null;

  async function handleRecheck(id: string) {
    setCheckingId(id);
    try {
      const res = await fetch(`/api/subdomains/${encodeURIComponent(id)}/check`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        ok: boolean;
        status: number;
        checkedAt?: number;
        error?: string | null;
      };
      setCheckFeedback((prev) => ({
        ...prev,
        [id]: { ok: data.ok, status: data.status, error: data.error },
      }));
      if (typeof data.status === "number") {
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  lastHealthStatus: data.status,
                  lastCheckedAt: data.checkedAt ?? Math.floor(Date.now() / 1000),
                }
              : item,
          ),
        );
      }
    } catch {
      setCheckFeedback((prev) => ({
        ...prev,
        [id]: { ok: false, status: 0, error: "Network error during check." },
      }));
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI strip (Vercel Web Analytics / GSC style) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <p className="text-xs text-zinc-500">All-Time Views</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-zinc-50">
            {totalViews.toLocaleString()}
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">
            Across {items.length} subdomain{items.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-zinc-500">Last {range} Days</p>
            {deltaPct !== null && (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-mono text-[10px] ${
                  deltaPct >= 0
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : "border-red-500/30 bg-red-500/10 text-red-400"
                }`}
              >
                {deltaPct >= 0 ? (
                  <TrendingUp className="h-2.5 w-2.5" />
                ) : (
                  <TrendingDown className="h-2.5 w-2.5" />
                )}
                {deltaPct >= 0 ? "+" : ""}
                {deltaPct}%
              </span>
            )}
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-cyan-400">
            {rangeViews.toLocaleString()}
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">
            {prevSeries.length > 0
              ? `Prev ${range}d: ${prevViews.toLocaleString()}`
              : "Full 30-day window"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <p className="text-xs text-zinc-500">Avg Views / Day</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {avgPerDay.toLocaleString()}
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">
            {peakDay && peakDay.views > 0
              ? `Peak: ${peakDay.views} (${formatShortDate(peakDay.date)})`
              : "No peak recorded yet"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-4">
          <p className="text-xs text-zinc-500">Origin Uptime</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-zinc-50">
            {healthyCount}
            <span className="text-sm font-normal text-zinc-500">
              {" "}
              / {items.length}
            </span>
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">
            {items.length > 0 && healthyCount === items.length
              ? "All origins responding 2xx/3xx"
              : "Check failing origins below"}
          </p>
        </div>
      </div>

      {/* Interactive Area Chart */}
      <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Page views over time
              </h2>
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
              {hoveredPoint
                ? `${hoveredPoint.date} · ${hoveredPoint.views.toLocaleString()} views`
                : `Edge-counted real page requests · Last ${range} days`}
            </p>
          </div>

          <div className="flex rounded-md border border-zinc-800 bg-[#09090b] p-0.5 text-xs">
            {([7, 14, 30] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRange(r);
                  setHoveredIdx(null);
                }}
                className={`rounded px-2.5 py-1 font-mono transition ${
                  range === r
                    ? "bg-[#18181b] text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {r}D
              </button>
            ))}
          </div>
        </div>

        {visibleSeries.length === 0 ? (
          <p className="py-14 text-center text-xs text-zinc-500">
            Claim a subdomain to start collecting edge view analytics.
          </p>
        ) : (
          <div className="mt-5">
            <div className="relative h-48 w-full">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                preserveAspectRatio="none"
                className="h-full w-full overflow-visible"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <defs>
                  <linearGradient id="viewsArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padTop + innerH * t;
                  return (
                    <line
                      key={t}
                      x1={0}
                      x2={chartW}
                      y1={y}
                      y2={y}
                      stroke="#27272a"
                      strokeDasharray={t === 1 ? undefined : "3 4"}
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Area & line */}
                {areaPath && <path d={areaPath} fill="url(#viewsArea)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Hover vertical guide + dot */}
                {hoveredPoint && (
                  <>
                    <line
                      x1={hoveredPoint.x}
                      x2={hoveredPoint.x}
                      y1={padTop}
                      y2={chartH - padBottom}
                      stroke="#52525b"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <circle
                      cx={hoveredPoint.x}
                      cy={hoveredPoint.y}
                      r="4.5"
                      fill="#09090b"
                      stroke="#22d3ee"
                      strokeWidth="2.2"
                    />
                  </>
                )}

                {/* Invisible hover hit targets */}
                {chartPoints.map((pt, idx) => {
                  const hitW =
                    chartPoints.length > 1 ? chartW / chartPoints.length : chartW;
                  return (
                    <rect
                      key={pt.date}
                      x={Math.max(0, pt.x - hitW / 2)}
                      y={0}
                      width={hitW}
                      height={chartH}
                      fill="transparent"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      className="cursor-crosshair"
                    />
                  );
                })}
              </svg>
            </div>

            <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-zinc-500">
              <span>{visibleSeries[0]?.date}</span>
              <span>Max: {maxViews.toLocaleString()} / day</span>
              <span>{visibleSeries[visibleSeries.length - 1]?.date}</span>
            </div>
          </div>
        )}
      </div>

      {/* Per-Subdomain Breakdown + Top Referrers */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Top subdomains
              </h2>
            </div>
            <span className="font-mono text-[10px] uppercase text-zinc-500">
              Share of views
            </span>
          </div>

          {sortedItems.length === 0 ? (
            <p className="mt-6 text-xs text-zinc-500">
              No subdomains claimed yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {sortedItems.map((item) => {
                const share =
                  totalViews > 0
                    ? Math.round((item.totalViews / totalViews) * 100)
                    : 0;
                return (
                  <div
                    key={item.id}
                    className="relative overflow-hidden rounded-md border border-zinc-800/80 bg-[#09090b]/80 px-3 py-2.5 text-xs"
                  >
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-cyan-500/10"
                      style={{ width: `${Math.max(share > 0 ? 4 : 0, share)}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-3">
                      <a
                        href={`https://${item.subdomain}.${rootDomain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-w-0 items-center gap-1 font-mono text-zinc-200 hover:text-cyan-300"
                      >
                        <span className="truncate">
                          {item.subdomain}.{rootDomain}
                        </span>
                        <ArrowUpRight className="h-3 w-3 shrink-0 text-zinc-500" />
                      </a>
                      <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                        <span className="text-zinc-500">{share}%</span>
                        <span className="font-medium text-zinc-100">
                          {item.totalViews.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Top referrers
              </h2>
            </div>
            <span className="font-mono text-[10px] uppercase text-zinc-500">
              Last 30 days
            </span>
          </div>

          {referrers.length === 0 ? (
            <p className="mt-6 text-xs text-zinc-500">
              No referrer data recorded yet for the last 30 days.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {referrers.map((r) => {
                const share =
                  totalReferrerViews > 0
                    ? Math.round((r.views / totalReferrerViews) * 100)
                    : 0;
                return (
                  <div
                    key={r.referrer}
                    className="relative overflow-hidden rounded-md border border-zinc-800/80 bg-[#09090b]/80 px-3 py-2.5 text-xs"
                  >
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-500/10"
                      style={{ width: `${Math.max(share > 0 ? 4 : 0, share)}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-3">
                      <span className="truncate font-mono text-zinc-300">
                        {r.referrer}
                      </span>
                      <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                        <span className="text-zinc-500">{share}%</span>
                        <span className="font-medium text-zinc-100">
                          {r.views.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Origin Health Panel */}
      <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-100">Origin health</h2>
          <span className="font-mono text-[11px] text-zinc-500">
            Auto-checked every 6 hours by Cloudflare Cron
          </span>
        </div>

        {items.length === 0 ? (
          <p className="mt-6 text-xs text-zinc-500">
            No subdomains configured yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-zinc-800">
            {items.map((item) => {
              const healthy =
                item.lastHealthStatus >= 200 && item.lastHealthStatus < 400;
              const feedback = checkFeedback[item.id];
              const isChecking = checkingId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-mono text-xs text-cyan-400">
                        {item.subdomain}.{rootDomain}
                      </p>
                      <span className="rounded-full border border-zinc-800 bg-[#09090b] px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      {healthy ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      <span
                        className={
                          healthy ? "text-emerald-300" : "text-amber-300"
                        }
                      >
                        HTTP {item.lastHealthStatus || "—"}
                      </span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-500">
                        {formatRelativeCheck(item.lastCheckedAt)}
                      </span>
                      {feedback && !feedback.ok && feedback.error && (
                        <span className="truncate text-red-400">
                          · {feedback.error}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isChecking}
                    onClick={() => handleRecheck(item.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded border border-zinc-700 bg-[#09090b] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
                  >
                    {isChecking ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    Re-check Origin
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
