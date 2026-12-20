"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Globe,
  Layers,
  Loader2,
  Plus,
  XCircle,
} from "lucide-react";
import type { SubdomainMode, SubdomainRecord } from "@/lib/subdomains";
import { CustomSelect } from "./custom-select";

const ACADEMIC_YEAR_OPTIONS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "Final Year",
  "Alumni",
] as const;

interface SubdomainsManagerProps {
  initialItems: SubdomainRecord[];
  rootDomain: string;
  maxQuota: number;
  initialClaim?: string;
}

export function SubdomainsManager({
  initialItems,
  rootDomain,
  maxQuota,
  initialClaim = "",
}: SubdomainsManagerProps) {
  const router = useRouter();
  const [items, setItems] = useState<SubdomainRecord[]>(initialItems);
  const [mode, setMode] = useState<SubdomainMode>("builder");
  const [subdomain, setSubdomain] = useState(
    initialClaim.toLowerCase().replace(/[^a-z0-9-]/g, ""),
  );
  const [targetUrl, setTargetUrl] = useState("");
  const [title, setTitle] = useState("");
  const [academicYear, setAcademicYear] = useState<string>("Final Year");
  const [techStackInput, setTechStackInput] = useState("");
  const [showInShowcase, setShowInShowcase] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    text: string;
    mode: SubdomainMode;
  } | null>(null);

  const quotaFull = items.length >= maxQuota;

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/subdomains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          subdomain: subdomain.trim().toLowerCase(),
          targetUrl: mode === "proxy" ? targetUrl.trim() : "",
          title: title.trim() || subdomain.trim().toLowerCase(),
          academicYear,
          techStack: techStackInput
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          showInShowcase,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        fqdn?: string;
        mode?: SubdomainMode;
        lastHealthStatus?: number;
      };

      if (!res.ok) {
        setError(data.error ?? "Failed to claim subdomain.");
        return;
      }

      const claimedMode = data.mode ?? mode;
      setSuccess({
        mode: claimedMode,
        text:
          claimedMode === "builder"
            ? `${data.fqdn} is claimed and ready! Open the Visual Portfolio Builder to design and publish it.`
            : `${data.fqdn} is now live (origin HTTP ${data.lastHealthStatus ?? 200}). Edge KV cache synced.`,
      });
      setSubdomain("");
      setTargetUrl("");
      setTitle("");
      setTechStackInput("");

      const listRes = await fetch("/api/subdomains");
      if (listRes.ok) {
        const listData = (await listRes.json()) as { items: SubdomainRecord[] };
        setItems(listData.items);
      }
      router.refresh();
    } catch {
      setError("Network error while claiming subdomain.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-zinc-800 bg-[#18181b]/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              Claim a new subdomain
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Build directly on UCSPyaySpace or connect an existing Vercel, Netlify, GitHub Pages, or Cloudflare Pages site.
            </p>
          </div>
          <span className="rounded-full border border-zinc-800 bg-[#09090b] px-3 py-1 font-mono text-xs text-zinc-400">
            Quota: {items.length} / {maxQuota}
          </span>
        </div>

        {/* 2-Path Mode Picker */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={quotaFull || submitting}
            onClick={() => setMode("builder")}
            className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition ${
              mode === "builder"
                ? "border-cyan-500/60 bg-cyan-500/10"
                : "border-zinc-800 bg-[#09090b] hover:border-zinc-700"
            }`}
          >
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                mode === "builder"
                  ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-400"
                  : "border-zinc-800 bg-zinc-900 text-zinc-400"
              }`}
            >
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-100">
                Use Portfolio Builder
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                No external hosting needed. Drag &amp; drop blocks and publish straight to your subdomain.
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={quotaFull || submitting}
            onClick={() => setMode("proxy")}
            className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition ${
              mode === "proxy"
                ? "border-cyan-500/60 bg-cyan-500/10"
                : "border-zinc-800 bg-[#09090b] hover:border-zinc-700"
            }`}
          >
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                mode === "proxy"
                  ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-400"
                  : "border-zinc-800 bg-zinc-900 text-zinc-400"
              }`}
            >
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-100">
                Connect External Site
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Zero-redirect proxy for <code className="font-mono">*.vercel.app</code>,{" "}
                <code className="font-mono">*.netlify.app</code>,{" "}
                <code className="font-mono">*.github.io</code>, or{" "}
                <code className="font-mono">*.pages.dev</code>.
              </p>
            </div>
          </button>
        </div>

        <form onSubmit={handleClaim} className="mt-5 space-y-4">
          <div className={`grid gap-4 ${mode === "proxy" ? "sm:grid-cols-2" : "sm:grid-cols-1"}`}>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Subdomain
              </label>
              <div className="flex overflow-hidden rounded-md border border-zinc-800 bg-[#09090b] focus-within:border-cyan-500/60">
                <input
                  type="text"
                  required
                  disabled={quotaFull || submitting}
                  value={subdomain}
                  onChange={(e) =>
                    setSubdomain(
                      e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    )
                  }
                  placeholder="kaungmyatthu"
                  className="w-full bg-transparent px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none disabled:opacity-50"
                />
                <span className="shrink-0 border-l border-zinc-800 bg-zinc-900/70 px-3 py-2 font-mono text-xs text-cyan-400">
                  .{rootDomain}
                </span>
              </div>
            </div>

            {mode === "proxy" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Target Origin URL (HTTPS)
                </label>
                <input
                  type="url"
                  required
                  disabled={quotaFull || submitting}
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://my-portfolio.vercel.app"
                  className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-cyan-500/60 focus:outline-none disabled:opacity-50"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Portfolio Title
              </label>
              <input
                type="text"
                disabled={quotaFull || submitting}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="My Developer Portfolio"
                className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-cyan-500/60 focus:outline-none disabled:opacity-50"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Academic Year
              </label>
              <CustomSelect
                value={academicYear}
                onChange={setAcademicYear}
                options={ACADEMIC_YEAR_OPTIONS}
                disabled={quotaFull || submitting}
                ariaLabel="Academic Year"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Tech Stack (comma separated)
              </label>
              <input
                type="text"
                disabled={quotaFull || submitting}
                value={techStackInput}
                onChange={(e) => setTechStackInput(e.target.value)}
                placeholder="Next.js, Flutter, TypeScript"
                className="w-full rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-cyan-500/60 focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={showInShowcase}
              onChange={(e) => setShowInShowcase(e.target.checked)}
              disabled={quotaFull || submitting}
              className="h-4 w-4 rounded border-zinc-700 bg-[#09090b] accent-cyan-400"
            />
            List this portfolio in the public{" "}
            <span className="font-mono text-zinc-200">/showcase</span> directory
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{success.text}</span>
              </div>
              {success.mode === "builder" && (
                <Link
                  href="/dashboard/builder"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                >
                  Open Builder
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-[11px] text-zinc-500">
              {mode === "builder"
                ? "Instant claim — no external hosting URL required. Syncs directly to Edge KV."
                : "Origin URL is ping-verified server-side before saving to D1 & KV."}
            </p>
            <button
              type="submit"
              disabled={quotaFull || submitting}
              className="inline-flex items-center gap-2 rounded-md bg-cyan-400 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {mode === "builder" ? "Claiming..." : "Verifying & claiming..."}
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  {quotaFull
                    ? "Quota reached"
                    : mode === "builder"
                      ? "Claim for Builder"
                      : "Verify & Claim"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-medium text-zinc-200">
          Claimed subdomains ({items.length})
        </h3>
        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-800 px-4 py-8 text-center text-xs text-zinc-500">
            You haven&apos;t claimed any subdomains yet. Use the form above to
            get started.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800 overflow-hidden rounded-lg border border-zinc-800 bg-[#18181b]/60">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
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
                        item.mode === "builder"
                          ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-400"
                          : "border-zinc-700 bg-zinc-900 text-zinc-300"
                      }`}
                    >
                      {item.mode === "builder" ? "BUILDER" : "PROXY"}
                    </span>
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
                    {item.mode === "builder"
                      ? "Hosted on UCSPyaySpace Visual Portfolio Builder"
                      : `${item.targetUrl} · HTTP ${item.lastHealthStatus || "—"}`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {item.mode === "builder" && (
                    <Link
                      href="/dashboard/builder"
                      className="rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-400 transition hover:bg-cyan-500/20"
                    >
                      Edit in Builder
                    </Link>
                  )}
                  <Link
                    href="/dashboard/settings"
                    className="rounded border border-zinc-800 bg-[#09090b] px-3 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
                  >
                    Settings
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
