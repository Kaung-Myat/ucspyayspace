"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import type { SubdomainRecord } from "@/lib/subdomains";
import { useConfirm } from "./confirm-dialog";
import { CustomSelect } from "./custom-select";

const ACADEMIC_YEAR_OPTIONS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "Final Year",
  "Alumni",
] as const;

interface SettingsManagerProps {
  initialItems: SubdomainRecord[];
  rootDomain: string;
}

function SubdomainSettingsCard({
  item,
  rootDomain,
  onUpdated,
  onDeleted,
}: {
  item: SubdomainRecord;
  rootDomain: string;
  onUpdated: (updated: SubdomainRecord) => void;
  onDeleted: (id: string) => void;
}) {
  const confirm = useConfirm();
  const [targetUrl, setTargetUrl] = useState(item.targetUrl);
  const [title, setTitle] = useState(item.title);
  const [academicYear, setAcademicYear] = useState(
    item.academicYear ?? "Final Year",
  );
  const [techStack, setTechStack] = useState(item.techStack.join(", "));
  const [thumbnailUrl, setThumbnailUrl] = useState(item.thumbnailUrl ?? "");
  const [showInShowcase, setShowInShowcase] = useState(item.showInShowcase);
  const [status, setStatus] = useState<"active" | "maintenance" | "suspended">(
    item.status,
  );

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const isSuspended = item.status === "suspended";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/subdomains/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUrl: targetUrl.trim(),
          title: title.trim(),
          academicYear,
          techStack: techStack
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          thumbnailUrl: thumbnailUrl.trim() || null,
          showInShowcase,
          status: isSuspended ? undefined : status,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        item?: SubdomainRecord;
      };

      if (!res.ok || !data.item) {
        setMessage({
          type: "err",
          text: data.error ?? "Failed to save settings.",
        });
        return;
      }

      onUpdated(data.item);
      setMessage({
        type: "ok",
        text: "Saved to D1 and synced with edge KV cache.",
      });
    } catch {
      setMessage({ type: "err", text: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const confirmed = await confirm({
      title: "Delete subdomain?",
      highlight: `${item.subdomain}.${rootDomain}`,
      description:
        "This immediately removes your subdomain from edge routing and clears it from the public showcase. This action cannot be undone.",
      confirmLabel: "Delete subdomain",
      variant: "danger",
    });
    if (!confirmed) return;

    setDeleting(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/subdomains/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setMessage({
          type: "err",
          text: data.error ?? "Failed to delete subdomain.",
        });
        return;
      }
      onDeleted(item.id);
    } catch {
      setMessage({ type: "err", text: "Network error while deleting." });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-xl border border-zinc-800 bg-[#18181b]/70 p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <p className="font-mono text-sm font-semibold text-cyan-400">
            {item.subdomain}.{rootDomain}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Last origin check: HTTP {item.lastHealthStatus || "—"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSuspended ? (
            <span className="rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1 font-mono text-[11px] uppercase text-red-400">
              Suspended by Admin
            </span>
          ) : (
            <CustomSelect
              value={status}
              onChange={(val) => setStatus(val as "active" | "maintenance")}
              options={[
                { value: "active", label: "Active", hint: "Serving live traffic" },
                { value: "maintenance", label: "Maintenance (503)", hint: "Shows maintenance page" },
              ]}
              align="right"
              className="w-44"
              buttonClassName="py-1.5 font-mono text-xs"
              ariaLabel="Subdomain status"
            />
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Target Origin URL
          </label>
          <input
            type="url"
            required
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-cyan-500/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Portfolio Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100 focus:border-cyan-500/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Academic Year
          </label>
          <CustomSelect
            value={academicYear}
            onChange={setAcademicYear}
            options={ACADEMIC_YEAR_OPTIONS}
            ariaLabel="Academic Year"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Tech Stack (comma separated)
          </label>
          <input
            type="text"
            value={techStack}
            onChange={(e) => setTechStack(e.target.value)}
            placeholder="Next.js, Flutter, Cloudflare"
            className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100 focus:border-cyan-500/60 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
          Custom Thumbnail URL (optional HTTPS)
        </label>
        <input
          type="url"
          value={thumbnailUrl}
          onChange={(e) => setThumbnailUrl(e.target.value)}
          placeholder="Leave blank to auto-generate live preview via mshots"
          className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-cyan-500/60 focus:outline-none"
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-300">
        <input
          type="checkbox"
          checked={showInShowcase}
          onChange={(e) => setShowInShowcase(e.target.checked)}
          className="h-4 w-4 rounded border-zinc-700 bg-[#09090b] accent-cyan-400"
        />
        Show in public <span className="font-mono text-zinc-200">/showcase</span>
      </label>

      {message && (
        <div
          className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
            message.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          {message.type === "ok" ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <XCircle className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4">
        <button
          type="button"
          disabled={deleting || saving}
          onClick={handleDelete}
          className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
        >
          {deleting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
          Delete
        </button>

        <button
          type="submit"
          disabled={saving || deleting}
          className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-cyan-300 disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" />
              Save changes
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export function SettingsManager({
  initialItems,
  rootDomain,
}: SettingsManagerProps) {
  const router = useRouter();
  const [items, setItems] = useState<SubdomainRecord[]>(initialItems);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-800 bg-[#18181b]/40 px-6 py-12 text-center">
        <p className="text-sm text-zinc-300">No subdomains to configure yet.</p>
        <p className="mt-1 text-xs text-zinc-500">
          Claim your first subdomain in the Subdomains tab to edit site
          settings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {items.map((item) => (
        <SubdomainSettingsCard
          key={item.id}
          item={item}
          rootDomain={rootDomain}
          onUpdated={(updated) => {
            setItems((prev) =>
              prev.map((x) => (x.id === updated.id ? updated : x)),
            );
            router.refresh();
          }}
          onDeleted={(id) => {
            setItems((prev) => prev.filter((x) => x.id !== id));
            router.refresh();
          }}
        />
      ))}
    </div>
  );
}
