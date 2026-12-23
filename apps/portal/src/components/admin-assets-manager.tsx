"use client";

import { useMemo, useState } from "react";
import type { AdminAssetRow } from "@/lib/admin-modules";
import { useConfirm } from "@/components/confirm-dialog";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(unixSec: number): string {
  if (!unixSec) return "—";
  return new Date(unixSec * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function AdminAssetsManager({
  initialAssets,
}: {
  initialAssets: AdminAssetRow[];
}) {
  const confirm = useConfirm();
  const [assets, setAssets] = useState<AdminAssetRow[]>(initialAssets);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "orphan" | "avatar" | "project" | "resume">("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((a) => {
      if (filter === "orphan" && !a.isOrphan) return false;
      if (
        (filter === "avatar" || filter === "project" || filter === "resume") &&
        a.category.toLowerCase() !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.r2Key.toLowerCase().includes(q) ||
        a.ownerEmail.toLowerCase().includes(q) ||
        a.contentType.toLowerCase().includes(q)
      );
    });
  }, [assets, query, filter]);

  function notify(type: "ok" | "err", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }

  async function handleDelete(asset: AdminAssetRow) {
    const ok = await confirm({
      title: "Delete R2 object permanently?",
      highlight: asset.r2Key,
      description:
        "This permanently removes the file from Cloudflare R2 and deletes its database record. This action cannot be undone.",
      confirmLabel: "Delete file",
      variant: "danger",
    });
    if (!ok) {
      return;
    }
    setDeletingId(asset.id);
    try {
      const res = await fetch(`/api/admin/assets/${asset.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Delete failed");
      }
      setAssets((prev) => prev.filter((item) => item.id !== asset.id));
      notify("ok", `Deleted ${asset.r2Key}`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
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
          placeholder="Search R2 key, owner email, or MIME type..."
          className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/60 focus:outline-none sm:max-w-sm"
        />

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["orphan", "Orphans"],
              ["avatar", "Avatar"],
              ["project", "Project"],
              ["resume", "Resume"],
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
              <th className="px-4 py-3 font-medium">R2 Key</th>
              <th className="px-4 py-3 font-medium">Owner</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium text-right">Size</th>
              <th className="px-4 py-3 font-medium">Uploaded</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  No R2 assets match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((asset) => (
                <tr key={asset.id} className="transition hover:bg-zinc-900/80">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <a
                        href={`/api/assets/${asset.r2Key}`}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-[280px] truncate font-mono text-[11px] text-cyan-300 hover:underline"
                        title={asset.r2Key}
                      >
                        {asset.r2Key}
                      </a>
                      {asset.isOrphan && (
                        <span className="shrink-0 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          Orphan
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      {asset.contentType}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{asset.ownerEmail}</td>
                  <td className="px-4 py-3">
                    <span className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-300">
                      {asset.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-zinc-200">
                    {formatBytes(asset.sizeBytes)}
                  </td>
                  <td className="px-4 py-3 text-zinc-400">
                    {formatDate(asset.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={deletingId === asset.id}
                      onClick={() => handleDelete(asset)}
                      className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                    >
                      {deletingId === asset.id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
