"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import type { ReservedKeywordRow } from "@/lib/admin";
import { useConfirm } from "./confirm-dialog";

interface AdminKeywordsManagerProps {
  initialKeywords: ReservedKeywordRow[];
}

export function AdminKeywordsManager({
  initialKeywords,
}: AdminKeywordsManagerProps) {
  const confirm = useConfirm();
  const [keywords, setKeywords] =
    useState<ReservedKeywordRow[]>(initialKeywords);
  const [keyword, setKeyword] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: keyword.trim().toLowerCase(),
          reason: reason.trim() || "Admin reserved",
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        keyword?: string;
        reason?: string;
      };
      if (!res.ok || !data.keyword) {
        setError(data.error ?? "Failed to add keyword.");
        return;
      }

      setKeywords((prev) => {
        const filtered = prev.filter((k) => k.keyword !== data.keyword);
        return [
          ...filtered,
          { keyword: data.keyword!, reason: data.reason ?? "Admin reserved" },
        ].sort((a, b) => a.keyword.localeCompare(b.keyword));
      });
      setKeyword("");
      setReason("");
    } catch {
      setError("Network error while adding keyword.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(target: string) {
    const ok = await confirm({
      title: "Remove reserved keyword?",
      highlight: target,
      description:
        "Once removed, students will be able to claim this subdomain name on the platform.",
      confirmLabel: "Remove keyword",
      variant: "warning",
    });
    if (!ok) return;
    setDeletingKey(target);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/keywords/${encodeURIComponent(target)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Failed to remove keyword.");
        return;
      }
      setKeywords((prev) => prev.filter((k) => k.keyword !== target));
    } catch {
      setError("Network error while removing keyword.");
    } finally {
      setDeletingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-[#18181b]/70 p-5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Keyword
          </label>
          <input
            type="text"
            required
            value={keyword}
            onChange={(e) =>
              setKeyword(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
            }
            placeholder="e.g. rector"
            className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        <div className="flex-[1.5]">
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Reason
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Official university reserved"
            className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-emerald-400 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          Reserve
        </button>
      </form>

      {error && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]/60">
        <div className="border-b border-zinc-800 px-4 py-3 font-mono text-[11px] uppercase text-zinc-500">
          {keywords.length} reserved keywords
        </div>
        <div className="divide-y divide-zinc-800">
          {keywords.map((row) => (
            <div
              key={row.keyword}
              className="flex items-center justify-between gap-4 px-4 py-3 text-xs"
            >
              <div className="min-w-0">
                <p className="font-mono font-medium text-zinc-100">
                  {row.keyword}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {row.reason ?? "Admin reserved"}
                </p>
              </div>
              <button
                type="button"
                disabled={deletingKey === row.keyword}
                onClick={() => handleDelete(row.keyword)}
                className="rounded border border-zinc-800 bg-[#09090b] p-1.5 text-zinc-400 transition hover:border-red-500/40 hover:text-red-300 disabled:opacity-50"
                aria-label={`Remove ${row.keyword}`}
              >
                {deletingKey === row.keyword ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
