"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Globe,
  LayoutGrid,
  List,
  Search,
  X,
} from "lucide-react";
import type { ShowcaseItem } from "@/lib/showcase";
import { CustomSelect } from "./custom-select";

type SortMode = "views" | "name";
type ViewMode = "grid" | "list";

const SORT_OPTIONS = [
  { value: "views", label: "Most viewed" },
  { value: "name", label: "Title A–Z" },
] as const;

function ShowcasePreviewImage({
  item,
  rootDomain,
}: {
  item: ShowcaseItem;
  rootDomain: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (failed) {
    return (
      <div className="flex h-full w-full flex-col bg-gradient-to-br from-zinc-900 via-[#0d1117] to-zinc-950 p-3">
        <div className="flex items-center gap-1.5 rounded-t-md border border-b-0 border-zinc-800/90 bg-zinc-950/90 px-2.5 py-1.5">
          <span className="h-2 w-2 rounded-full bg-zinc-700" />
          <span className="h-2 w-2 rounded-full bg-zinc-700" />
          <span className="h-2 w-2 rounded-full bg-zinc-700" />
          <span className="ml-2 truncate font-mono text-[10px] text-zinc-500">
            {item.subdomain}.{rootDomain}
          </span>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center rounded-b-md border border-zinc-800/90 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.1),transparent_65%)] px-4 text-center">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">
            <Globe className="h-4 w-4" />
          </div>
          <p className="max-w-full truncate text-xs font-medium text-zinc-200">
            {item.title}
          </p>
          <p className="mt-0.5 max-w-full truncate font-mono text-[10px] text-zinc-500">
            {item.subdomain}.{rootDomain}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-zinc-900/80" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.thumbnailUrl}
        alt={`${item.title} preview`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03] ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}

interface ShowcaseDirectoryProps {
  items: ShowcaseItem[];
  years: string[];
  techTags: string[];
  rootDomain: string;
}

export function ShowcaseDirectory({
  items,
  years,
  techTags,
  rootDomain,
}: ShowcaseDirectoryProps) {
  const [query, setQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [selectedTech, setSelectedTech] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortMode>("views");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pageSize = viewMode === "grid" ? 9 : 12;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedYear !== "all" && item.academicYear !== selectedYear) {
        return false;
      }
      if (selectedTech !== "all" && !item.techStack.includes(selectedTech)) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subdomain.toLowerCase().includes(q) ||
        item.ownerName.toLowerCase().includes(q) ||
        item.techStack.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === "name") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return [...list].sort((a, b) => b.totalViews - a.totalViews);
  }, [items, query, selectedYear, selectedTech, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginated = filtered.slice(startIdx, startIdx + pageSize);

  // Reset to page 1 when filters/search/sort/view change.
  useEffect(() => {
    setPage(1);
  }, [query, selectedYear, selectedTech, sortBy, viewMode]);

  const hasFilters =
    query.trim().length > 0 || selectedYear !== "all" || selectedTech !== "all";

  function handleCopy(e: React.MouseEvent, id: string, url: string) {
    e.preventDefault();
    e.stopPropagation();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  }

  return (
    <div className="space-y-6">
      {/* Modern Toolbar */}
      <div className="space-y-3.5 rounded-xl border border-zinc-800 bg-[#18181b]/60 p-4 backdrop-blur">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search student, portfolio title, subdomain, or tech stack..."
              className="w-full rounded-md border border-zinc-800 bg-[#09090b] py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              value={sortBy}
              onChange={(val) => setSortBy(val as SortMode)}
              options={SORT_OPTIONS}
              className="w-36"
              buttonClassName="py-2 text-xs font-mono"
              align="right"
              ariaLabel="Sort portfolios"
            />

            <div className="inline-flex rounded-md border border-zinc-800 bg-[#09090b] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`rounded p-1.5 transition ${
                  viewMode === "grid"
                    ? "bg-[#18181b] text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                className={`rounded p-1.5 transition ${
                  viewMode === "list"
                    ? "bg-[#18181b] text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedYear("all");
                  setSelectedTech("all");
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-800 bg-[#09090b] px-2.5 py-2 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        {(years.length > 0 || techTags.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {years.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedYear("all")}
                  className={`rounded-full border px-2.5 py-1 text-xs transition ${
                    selectedYear === "all"
                      ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                      : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  All years
                </button>
                {years.map((year) => (
                  <button
                    key={year}
                    type="button"
                    onClick={() => setSelectedYear(year)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition ${
                      selectedYear === year
                        ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                        : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    }`}
                  >
                    {year}
                  </button>
                ))}
              </>
            )}

            {techTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-l border-zinc-800 pl-2">
                {techTags.slice(0, 10).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setSelectedTech(selectedTech === tag ? "all" : tag)
                    }
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] transition ${
                      selectedTech === tag
                        ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                        : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Results meta */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between font-mono text-[11px] text-zinc-500">
          <span>
            Showing {startIdx + 1}–{Math.min(startIdx + pageSize, filtered.length)} of{" "}
            {filtered.length} portfolio{filtered.length === 1 ? "" : "s"}
          </span>
          {totalPages > 1 && (
            <span>
              Page {safePage} / {totalPages}
            </span>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#18181b]/40 px-6 py-16 text-center">
          <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
            {items.length === 0 ? "No portfolios published yet" : "No matching results"}
          </p>
          <p className="mt-2 text-sm text-zinc-400">
            {items.length === 0
              ? `Be the first UCSPyay student to claim a .${rootDomain} portfolio.`
              : "Try clearing your search or selecting a different filter."}
          </p>
          {items.length === 0 && (
            <Link
              href="/dashboard"
              className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-cyan-400 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-cyan-300"
            >
              Claim your subdomain
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {paginated.map((item) => {
            const liveUrl = `https://${item.subdomain}.${rootDomain}`;
            const isCopied = copiedId === item.id;
            return (
              <a
                key={item.id}
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]/60 transition duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 hover:bg-[#18181b] hover:shadow-xl hover:shadow-cyan-950/20"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-zinc-800 bg-zinc-950">
                  <ShowcasePreviewImage item={item} rootDomain={rootDomain} />
                  <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, item.id, liveUrl)}
                      aria-label={`Copy URL for ${item.subdomain}`}
                      title="Copy URL"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-zinc-700/80 bg-zinc-950/80 text-zinc-300 backdrop-blur transition hover:border-cyan-500/50 hover:text-cyan-300"
                    >
                      {isCopied ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider backdrop-blur ${
                        item.status === "maintenance"
                          ? "border-amber-500/40 bg-zinc-950/80 text-amber-300"
                          : "border-emerald-500/40 bg-zinc-950/80 text-emerald-300"
                      }`}
                    >
                      {item.status === "maintenance" ? "maint" : "live"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-zinc-100 group-hover:text-cyan-300">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 truncate font-mono text-xs text-cyan-400">
                        {item.subdomain}.{rootDomain}
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cyan-400" />
                  </div>

                  {item.techStack.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.techStack.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-zinc-800 bg-[#09090b] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-3 text-xs text-zinc-400">
                    <div className="flex min-w-0 items-center gap-2">
                      {item.ownerAvatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.ownerAvatarUrl}
                          alt={item.ownerName}
                          className="h-5 w-5 rounded-full border border-zinc-700 object-cover"
                        />
                      ) : (
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 font-mono text-[10px] text-zinc-300">
                          {item.ownerName.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="truncate text-xs text-zinc-300">
                        {item.ownerName}
                      </span>
                      {item.academicYear && (
                        <span className="hidden shrink-0 font-mono text-[10px] text-zinc-500 sm:inline">
                          · {item.academicYear}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-zinc-500">
                      <Eye className="h-3 w-3" />
                      {item.totalViews.toLocaleString()}
                    </span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]/60">
          {paginated.map((item) => {
            const liveUrl = `https://${item.subdomain}.${rootDomain}`;
            const isCopied = copiedId === item.id;
            return (
              <a
                key={item.id}
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-zinc-900/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {item.ownerAvatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.ownerAvatarUrl}
                      alt={item.ownerName}
                      className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 font-mono text-xs text-zinc-300">
                      {item.ownerName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-zinc-100 group-hover:text-cyan-300">
                        {item.title}
                      </h2>
                      <span className="truncate font-mono text-xs text-cyan-400">
                        {item.subdomain}.{rootDomain}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">
                      {item.ownerName}
                      {item.academicYear ? ` · ${item.academicYear}` : ""}
                      {item.techStack.length > 0
                        ? ` · ${item.techStack.slice(0, 3).join(", ")}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-zinc-400">
                    <Eye className="h-3.5 w-3.5 text-zinc-500" />
                    {item.totalViews.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, item.id, liveUrl)}
                    aria-label={`Copy URL for ${item.subdomain}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-zinc-800 bg-[#09090b] text-zinc-400 transition hover:border-cyan-500/40 hover:text-cyan-300"
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <ArrowUpRight className="h-4 w-4 text-zinc-500 group-hover:text-cyan-400" />
                </div>
              </a>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <nav
          aria-label="Showcase pagination"
          className="flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-5"
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#18181b] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                aria-current={n === safePage ? "page" : undefined}
                className={`h-8 min-w-[32px] rounded-md border px-2 font-mono text-xs transition ${
                  n === safePage
                    ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                    : "border-zinc-800 bg-[#18181b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#18181b] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </nav>
      )}
    </div>
  );
}
