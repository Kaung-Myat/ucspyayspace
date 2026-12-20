"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Loader2, Search, XCircle } from "lucide-react";

interface CheckResponse {
  available: boolean;
  subdomain: string;
  fqdn: string;
  reason?: string;
  message: string;
}

interface SubdomainCheckerProps {
  rootDomain: string;
}

export function SubdomainChecker({ rootDomain }: SubdomainCheckerProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CheckResponse | null>(null);

  const normalized = input.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");

  useEffect(() => {
    if (!normalized) {
      setResult(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/subdomains/check?name=${encodeURIComponent(normalized)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const data = (await res.json()) as CheckResponse;
        setResult(data);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setResult({
          available: false,
          subdomain: normalized,
          fqdn: `${normalized}.${rootDomain}`,
          reason: "network_error",
          message: "Could not check availability right now.",
        });
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [normalized, rootDomain]);

  return (
    <div className="w-full max-w-xl">
      <div className="flex min-w-0 items-center overflow-hidden rounded-lg border border-zinc-800 bg-[#18181b] transition focus-within:border-cyan-500/60 focus-within:ring-1 focus-within:ring-cyan-500/30">
        <span className="pl-3 text-zinc-500 sm:pl-3.5">
          <Search className="h-4 w-4" />
        </span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="yourname"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          aria-label="Check subdomain availability"
          className="min-w-0 flex-1 bg-transparent px-2.5 py-2.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none sm:px-3 sm:py-3 sm:text-sm"
        />
        <span className="shrink-0 border-l border-zinc-800 bg-zinc-900/70 px-2.5 py-2.5 font-mono text-xs text-cyan-400 sm:px-3.5 sm:py-3 sm:text-sm">
          .{rootDomain}
        </span>
      </div>

      <div className="mt-3 min-h-[28px]">
        {loading && (
          <div className="inline-flex items-center gap-2 font-mono text-xs text-cyan-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Checking {normalized}.{rootDomain}...
          </div>
        )}

        {!loading && result && result.available && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2">
            <div className="flex items-center gap-2 font-mono text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                <strong>{result.fqdn}</strong> is available
              </span>
            </div>
            <Link
              href={`/dashboard?claim=${encodeURIComponent(result.subdomain)}`}
              className="inline-flex items-center gap-1 rounded bg-emerald-400 px-2.5 py-1 text-xs font-medium text-zinc-950 transition hover:bg-emerald-300"
            >
              Claim
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        )}

        {!loading && result && !result.available && (
          <div className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-[#18181b]/80 px-3 py-1.5 font-mono text-xs text-amber-300">
            <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              {result.fqdn ? `${result.fqdn} — ` : ""}
              {result.message}
            </span>
          </div>
        )}

        {!loading && !result && (
          <p className="font-mono text-xs text-zinc-500">
            Try lowercase letters, numbers, or hyphens (3–32 chars).
          </p>
        )}
      </div>
    </div>
  );
}
