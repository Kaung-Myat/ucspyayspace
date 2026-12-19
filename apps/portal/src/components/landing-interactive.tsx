"use client";

import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Copy } from "lucide-react";

interface ProviderExample {
  id: string;
  label: string;
  subdomain: string;
  originHost: string;
  latency: string;
  note: string;
}

const PROVIDER_EXAMPLES: ProviderExample[] = [
  {
    id: "vercel",
    label: "Vercel",
    subdomain: "kaungmratthu",
    originHost: "portfolio-v2.vercel.app",
    latency: "1ms KV HIT",
    note: "Next.js App Router, /_next/static assets & client routes proxied intact.",
  },
  {
    id: "netlify",
    label: "Netlify",
    subdomain: "myatnoe",
    originHost: "myatnoe-dev.netlify.app",
    latency: "1ms KV HIT",
    note: "SPA redirects rewritten back to your custom subdomain.",
  },
  {
    id: "github",
    label: "GitHub Pages",
    subdomain: "thura",
    originHost: "thura-dev.github.io",
    latency: "1ms KV HIT",
    note: "Static portfolios, docs, and project pages served over HTTPS.",
  },
  {
    id: "pages",
    label: "CF Pages",
    subdomain: "hnin",
    originHost: "hnin-studio.pages.dev",
    latency: "1ms KV HIT",
    note: "Edge-native sites paired with built-in daily view analytics.",
  },
];

export function EdgeProxyVisualizer({ rootDomain }: { rootDomain: string }) {
  const [activeId, setActiveId] = useState<string>("vercel");
  const [copied, setCopied] = useState(false);

  const current =
    PROVIDER_EXAMPLES.find((p) => p.id === activeId) ?? PROVIDER_EXAMPLES[0];
  const publicHost = `${current.subdomain}.${rootDomain}`;
  const publicUrl = `https://${publicHost}`;

  function handleCopy() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(publicUrl).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]/70 shadow-2xl shadow-black/40">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-[#09090b]/90 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
          <span className="ml-2 font-mono text-[11px] text-zinc-500">
            edge-router.ts
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#18181b] px-2 py-0.5 font-mono text-[10px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy URL
            </>
          )}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-zinc-800/80 bg-[#09090b]/40 px-4 py-2.5">
        {PROVIDER_EXAMPLES.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
                active
                  ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                  : "border-zinc-800 bg-[#18181b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3 p-5 font-mono text-xs">
        <div className="flex items-center justify-between gap-2 rounded-md border border-zinc-800/90 bg-[#09090b] px-3 py-2.5">
          <span className="truncate text-cyan-400">{publicHost}</span>
          <span className="shrink-0 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-400">
            GET 200
          </span>
        </div>

        <div className="flex items-center gap-2 pl-2 text-[11px] text-zinc-500">
          <ArrowRight className="h-3.5 w-3.5 text-cyan-500/70" />
          <span>KV lookup</span>
          <span className="text-zinc-400">sub:{current.subdomain}</span>
          <span className="ml-auto text-emerald-400">{current.latency}</span>
        </div>

        <div className="rounded-md border border-zinc-800/90 bg-[#09090b]/80 p-3 text-[11px] leading-relaxed">
          <p className="text-zinc-500">
            <span className="text-zinc-300">Host:</span> {current.originHost}
          </p>
          <p className="text-zinc-500">
            <span className="text-zinc-300">X-Forwarded-Host:</span> {publicHost}
          </p>
          <p className="text-zinc-500">
            <span className="text-zinc-300">redirect:</span>{" "}
            <span className="text-cyan-300">&quot;manual&quot;</span>{" "}
            <span className="text-zinc-600">// zero URL leak</span>
          </p>
          <p className="mt-2 border-t border-zinc-800/80 pt-2 text-zinc-400">
            {current.note}
          </p>
        </div>
      </div>
    </div>
  );
}

const SUPPORTED_STACK = [
  "Vercel",
  "Netlify",
  "GitHub Pages",
  "Cloudflare Pages",
  "Next.js",
  "React",
  "Vite",
  "Astro",
  "Flutter Web",
  "Tailwind CSS",
  "Gcore CDN",
  "Cloudflare Workers",
];

export function PlatformsMarquee() {
  const track = [...SUPPORTED_STACK, ...SUPPORTED_STACK];

  return (
    <section
      aria-label="Supported platforms and frameworks"
      className="relative mt-16 overflow-hidden border-y border-zinc-800/70 py-4"
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#09090b] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#09090b] to-transparent" />

      <div className="flex w-max animate-[marquee_28s_linear_infinite] items-center gap-8 hover:[animation-play-state:paused]">
        {track.map((name, idx) => (
          <span
            key={`${name}-${idx}`}
            className="inline-flex shrink-0 items-center gap-2 font-mono text-xs text-zinc-400 transition hover:text-zinc-100"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
            {name}
          </span>
        ))}
      </div>
    </section>
  );
}

export interface FaqEntry {
  q: string;
  a: string;
}

export function InteractiveFaq({ items }: { items: FaqEntry[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mt-6 divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]/40">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-zinc-900/40"
            >
              <span className="text-sm font-medium text-zinc-100">{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 ${
                  isOpen ? "rotate-180 text-cyan-400" : ""
                }`}
              />
            </button>
            <div
              className={`grid transition-all duration-200 ease-out ${
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-4 text-sm leading-relaxed text-zinc-400">
                  {item.a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
