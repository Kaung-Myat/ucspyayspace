"use client";

import { useMemo, useState } from "react";
import type { ShowcaseOpsRow } from "@/lib/admin-modules";

function formatRelativeTime(unixSec: number | null): string {
  if (!unixSec) return "Never";
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSec);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function AdminShowcaseOps({
  initialRows,
  rootDomain,
  migrationNeeded,
}: {
  initialRows: ShowcaseOpsRow[];
  rootDomain: string;
  migrationNeeded: boolean;
}) {
  const [rows, setRows] = useState<ShowcaseOpsRow[]>(initialRows);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "featured" | "failing" | "builder" | "proxy">("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "featured" && !r.featured) return false;
      if (filter === "builder" && r.mode !== "builder") return false;
      if (filter === "proxy" && r.mode !== "proxy") return false;
      if (
        filter === "failing" &&
        r.lastHealthStatus >= 200 &&
        r.lastHealthStatus < 400
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.subdomain.toLowerCase().includes(q) ||
        r.ownerEmail.toLowerCase().includes(q) ||
        r.targetUrl.toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  function notify(type: "ok" | "err", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }

  async function runOp(
    row: ShowcaseOpsRow,
    action: "toggle_featured" | "sync_kv" | "health_check",
  ) {
    const key = `${row.id}:${action}`;
    setBusyKey(key);
    try {
      const res = await fetch(`/api/admin/subdomains/${row.id}/ops`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "toggle_featured"
            ? { action, featured: !row.featured }
            : { action },
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        featured?: boolean;
        lastHealthStatus?: number;
        lastCheckedAt?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || "Operation failed");
      }

      if (action === "toggle_featured") {
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id
              ? { ...item, featured: Boolean(data.featured) }
              : item,
          ),
        );
        notify(
          "ok",
          `${row.subdomain} ${data.featured ? "pinned to Featured" : "unpinned"}`,
        );
      } else if (action === "sync_kv") {
        notify("ok", `Edge KV synced for sub:${row.subdomain}`);
      } else if (action === "health_check") {
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  lastHealthStatus: data.lastHealthStatus ?? 0,
                  lastCheckedAt: data.lastCheckedAt ?? Math.floor(Date.now() / 1000),
                }
              : item,
          ),
        );
        notify(
          "ok",
          `Health check for ${row.subdomain}: HTTP ${data.lastHealthStatus ?? 0}`,
        );
      }
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Operation failed");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-4">
      {migrationNeeded && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Featured pinning requires migration{" "}
          <code className="font-mono text-amber-100">0004_admin_modules.sql</code>.
          KV Sync and Health Check still work right now.
        </div>
      )}

      {toast && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            toast.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {toast.msg}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search subdomain, owner, or origin URL..."
          className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/60 focus:outline-none sm:max-w-sm"
        />

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["featured", "Featured"],
              ["failing", "Failing"],
              ["builder", "Builder"],
              ["proxy", "Proxy"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-md border px-2.5 py-1.5 text-xs transition ${
                filter === value
                  ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"
                  : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/50">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-zinc-800 bg-zinc-950/60 text-[11px] uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Subdomain</th>
              <th className="px-4 py-3 font-medium">Mode / Status</th>
              <th className="px-4 py-3 font-medium">Origin Health</th>
              <th className="px-4 py-3 font-medium text-right">Views</th>
              <th className="px-4 py-3 font-medium text-right">Edge Ops</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                  No subdomains match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const healthy =
                  row.lastHealthStatus >= 200 && row.lastHealthStatus < 400;
                return (
                  <tr
                    key={row.id}
                    className="transition hover:bg-zinc-900/80"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <a
                          href={`https://${row.subdomain}.${rootDomain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono font-medium text-cyan-300 hover:underline"
                        >
                          {row.subdomain}.{rootDomain}
                        </a>
                        {row.featured && (
                          <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                            Featured
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                        {row.ownerEmail}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                            row.mode === "builder"
                              ? "border border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                              : "border border-zinc-700 bg-zinc-800 text-zinc-300"
                          }`}
                        >
                          {row.mode}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                            row.status === "active"
                              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : row.status === "maintenance"
                                ? "border border-amber-500/30 bg-amber-500/10 text-amber-300"
                                : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`font-mono text-[11px] ${
                          healthy ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {row.lastHealthStatus > 0
                          ? `HTTP ${row.lastHealthStatus}`
                          : "Unchecked / Error"}
                      </span>
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        {formatRelativeTime(row.lastCheckedAt)}
                      </p>
                    </td>

                    <td className="px-4 py-3 text-right font-mono text-zinc-200">
                      {row.totalViews.toLocaleString()}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={migrationNeeded || busyKey === `${row.id}:toggle_featured`}
                          onClick={() => runOp(row, "toggle_featured")}
                          className={`rounded-md border px-2 py-1 text-[11px] transition disabled:opacity-40 ${
                            row.featured
                              ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20"
                              : "border-zinc-700 bg-zinc-800/80 text-zinc-300 hover:border-zinc-600"
                          }`}
                        >
                          {row.featured ? "Unpin" : "Feature"}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${row.id}:sync_kv`}
                          onClick={() => runOp(row, "sync_kv")}
                          className="rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-1 text-[11px] text-zinc-300 transition hover:border-cyan-500/40 hover:text-cyan-200 disabled:opacity-40"
                        >
                          {busyKey === `${row.id}:sync_kv` ? "Syncing..." : "Sync KV"}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${row.id}:health_check`}
                          onClick={() => runOp(row, "health_check")}
                          className="rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-1 text-[11px] text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-200 disabled:opacity-40"
                        >
                          {busyKey === `${row.id}:health_check` ? "Checking..." : "Check"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
