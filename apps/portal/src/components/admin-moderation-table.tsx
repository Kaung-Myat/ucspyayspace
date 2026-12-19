"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { AdminSubdomainRow } from "@/lib/admin";
import { useConfirm } from "./confirm-dialog";

interface AdminModerationTableProps {
  initialRows: AdminSubdomainRow[];
  rootDomain: string;
}

export function AdminModerationTable({
  initialRows,
  rootDomain,
}: AdminModerationTableProps) {
  const router = useRouter();
  const confirm = useConfirm();
  const [rows, setRows] = useState<AdminSubdomainRow[]>(initialRows);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "maintenance" | "suspended"
  >("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.subdomain.toLowerCase().includes(q) ||
        r.targetUrl.toLowerCase().includes(q) ||
        r.ownerEmail.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q)
      );
    });
  }, [rows, query, statusFilter]);

  async function toggleSuspend(row: AdminSubdomainRow) {
    const nextStatus = row.status === "suspended" ? "active" : "suspended";
    if (nextStatus === "suspended") {
      const ok = await confirm({
        title: "Suspend subdomain?",
        highlight: `${row.subdomain}.${rootDomain}`,
        description:
          "Visitors will immediately receive a 403 suspended page until you restore this subdomain. Edge KV cache updates right away.",
        confirmLabel: "Suspend",
        variant: "warning",
      });
      if (!ok) return;
    }
    setBusyId(row.id);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/subdomains/${encodeURIComponent(row.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      const data = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        setFeedback(data.error ?? "Failed to update status.");
        return;
      }

      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, status: nextStatus } : item,
        ),
      );
      setFeedback(
        `${row.subdomain}.${rootDomain} → ${nextStatus.toUpperCase()} (KV synced).`,
      );
      router.refresh();
    } catch {
      setFeedback("Network error while updating status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(row: AdminSubdomainRow) {
    const ok = await confirm({
      title: "Permanently delete subdomain?",
      highlight: `${row.subdomain}.${rootDomain}`,
      description:
        "This permanently removes the record from D1 and purges its edge KV route. The student can reclaim this name later if it is not reserved.",
      confirmLabel: "Delete permanently",
      variant: "danger",
    });
    if (!ok) return;

    setBusyId(row.id);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/subdomains/${encodeURIComponent(row.id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setFeedback(data.error ?? "Failed to delete subdomain.");
        return;
      }
      setRows((prev) => prev.filter((item) => item.id !== row.id));
      setFeedback(`Deleted ${row.subdomain}.${rootDomain} (KV purged).`);
      router.refresh();
    } catch {
      setFeedback("Network error while deleting.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subdomain, origin URL, or student email..."
            className="w-full rounded-md border border-zinc-800 bg-[#18181b] py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "active", "maintenance", "suspended"] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full border px-2.5 py-1 font-mono text-[11px] uppercase transition ${
                  statusFilter === st
                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                    : "border-zinc-800 bg-[#18181b] text-zinc-400 hover:border-zinc-700"
                }`}
              >
                {st}
              </button>
            ),
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-md border border-zinc-800 bg-[#18181b] px-3 py-2 font-mono text-xs text-cyan-300">
          {feedback}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#18181b]/60">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 bg-[#09090b]/60 font-mono text-[11px] uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Subdomain</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Health</th>
              <th className="px-4 py-3">Views</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-zinc-500"
                >
                  No subdomains match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const healthy =
                  row.lastHealthStatus >= 200 && row.lastHealthStatus < 400;
                const isBusy = busyId === row.id;
                return (
                  <tr key={row.id} className="hover:bg-zinc-900/40">
                    <td className="px-4 py-3">
                      <a
                        href={`https://${row.subdomain}.${rootDomain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono font-medium text-cyan-400 hover:text-cyan-300"
                      >
                        {row.subdomain}.{rootDomain}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                      <p className="mt-0.5 max-w-xs truncate font-mono text-[10px] text-zinc-500">
                        {row.targetUrl}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-zinc-200">{row.ownerName}</p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        {row.ownerEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <span
                        className={
                          healthy ? "text-emerald-400" : "text-amber-400"
                        }
                      >
                        {row.lastHealthStatus || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-300">
                      {row.totalViews.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase ${
                          row.status === "active"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : row.status === "maintenance"
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                              : "border-red-500/30 bg-red-500/10 text-red-400"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => toggleSuspend(row)}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
                            row.status === "suspended"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                              : "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : row.status === "suspended" ? (
                            <ShieldCheck className="h-3 w-3" />
                          ) : (
                            <ShieldAlert className="h-3 w-3" />
                          )}
                          {row.status === "suspended" ? "Restore" : "Suspend"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(row)}
                          aria-label={`Delete ${row.subdomain}`}
                          className="rounded border border-zinc-800 bg-[#09090b] p-1 text-zinc-400 transition hover:border-red-500/40 hover:text-red-300 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
