"use client";

import { useState } from "react";
import type { AnnouncementRow } from "@/lib/admin-modules";
import { useConfirm } from "@/components/confirm-dialog";

function formatDate(unixSec: number | null): string {
  if (!unixSec) return "No expiry";
  return new Date(unixSec * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function AdminAnnouncementsManager({
  initialItems,
  migrationNeeded,
}: {
  initialItems: AnnouncementRow[];
  migrationNeeded: boolean;
}) {
  const confirm = useConfirm();
  const [items, setItems] = useState<AnnouncementRow[]>(initialItems);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [level, setLevel] = useState<"info" | "warning" | "success">("info");
  const [expiresInDays, setExpiresInDays] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  function notify(type: "ok" | "err", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    try {
      const days = Number(expiresInDays);
      const expiresAt =
        expiresInDays.trim() !== "" && Number.isFinite(days) && days > 0
          ? Math.floor(Date.now() / 1000) + Math.floor(days * 86400)
          : null;

      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, level, expiresAt }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        item?: AnnouncementRow;
      };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "Failed to publish announcement");
      }
      setItems((prev) => [data.item!, ...prev]);
      setTitle("");
      setBody("");
      setExpiresInDays("");
      notify("ok", "Announcement published to Student Console.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Create failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(item: AnnouncementRow) {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/announcements/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !item.active }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        active?: boolean;
      };
      if (!res.ok) throw new Error(data.error || "Update failed");
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, active: Boolean(data.active) } : row,
        ),
      );
      notify(
        "ok",
        `Announcement ${data.active ? "activated" : "hidden"} on dashboard.`,
      );
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: AnnouncementRow) {
    const ok = await confirm({
      title: "Delete announcement?",
      highlight: item.title,
      description:
        "This removes the announcement banner from the Student Console permanently.",
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/announcements/${item.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      notify("ok", "Announcement deleted.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {migrationNeeded && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Apply D1 migration{" "}
          <code className="font-mono text-amber-100">0004_admin_modules.sql</code>{" "}
          to enable console announcements.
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

      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
      >
        <p className="text-xs font-medium text-zinc-200">
          New Console Announcement
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Scheduled Maintenance)"
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/60 focus:outline-none sm:col-span-2"
          />
          <select
            value={level}
            onChange={(e) =>
              setLevel(e.target.value as "info" | "warning" | "success")
            }
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-cyan-500/60 focus:outline-none"
          >
            <option value="info">Info (Cyan)</option>
            <option value="warning">Warning (Amber)</option>
            <option value="success">Success (Emerald)</option>
          </select>
        </div>

        <textarea
          rows={2}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Message shown in Student Console header banner..."
          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/60 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-[11px] text-zinc-400">
            Auto-expire after (days, optional):
            <input
              type="number"
              min={1}
              max={365}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              placeholder="e.g. 7"
              className="w-20 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-xs text-zinc-100 focus:border-cyan-500/60 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={submitting || migrationNeeded}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-40"
          >
            {submitting ? "Publishing..." : "Publish Banner"}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-8 text-center text-xs text-zinc-500">
            No announcements created yet.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                      item.level === "warning"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        : item.level === "success"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                    }`}
                  >
                    {item.level}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                      item.active
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : "border-zinc-700 bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {item.active ? "Active" : "Hidden"}
                  </span>
                  <p className="text-xs font-medium text-zinc-100">
                    {item.title}
                  </p>
                </div>
                <p className="text-xs text-zinc-400">{item.body}</p>
                <p className="font-mono text-[10px] text-zinc-500">
                  By {item.createdByEmail} · Expires: {formatDate(item.expiresAt)}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => toggleActive(item)}
                  className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-200 transition hover:border-zinc-600 disabled:opacity-40"
                >
                  {item.active ? "Hide" : "Activate"}
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => handleDelete(item)}
                  className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
