import Link from "next/link";
import { ArrowRight, Globe, Layers, ShieldCheck, Zap } from "lucide-react";
import { getRootDomain } from "@/lib/env";
import { getPlatformStats } from "@/lib/showcase";
import { SubdomainChecker } from "@/components/subdomain-checker";
import { BuilderShowcase } from "@/components/builder-showcase";
import {
  EdgeProxyVisualizer,
  InteractiveFaq,
  PlatformsMarquee,
} from "@/components/landing-interactive";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [rootDomain, stats] = await Promise.all([
    getRootDomain(),
    getPlatformStats(),
  ]);

  const faqs = [
    {
      q: "Which hosting platforms are supported?",
      a: "Any HTTPS deployment hosted on *.vercel.app, *.netlify.app, *.github.io, or *.pages.dev. We verify the origin server-side before activating your subdomain.",
    },
    {
      q: "Does my custom subdomain redirect visitors away?",
      a: `No. Our Cloudflare Edge reverse proxy rewrites Host and Location headers so visitors stay on yourname.${rootDomain} while assets and routes load cleanly.`,
    },
    {
      q: "Do visitors in Myanmar need a VPN?",
      a: "UCSPyaySpace is fronted by Gcore Wildcard CDN over Cloudflare Workers to keep student portfolios reachable without a VPN across local ISPs.",
    },
    {
      q: "How many subdomains can one student claim?",
      a: "Each authenticated UCSPyay student account can manage multiple portfolio subdomains with optional public listing on the showcase directory.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="UCSPyaySpace"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-md ring-1 ring-zinc-800"
            />
            <span className="text-sm font-semibold tracking-tight text-zinc-100">
              UCSPyaySpace
            </span>
          </Link>

          <nav className="flex items-center gap-5 text-sm">
            <Link
              href="/showcase"
              className="text-zinc-400 transition hover:text-zinc-100"
            >
              Showcase
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#18181b] px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:border-cyan-500/50 hover:text-cyan-300"
            >
              Console
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
        <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-400 sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Edge Router Live · VPN-Free in Myanmar
            </div>

            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
              Your own{" "}
              <span className="font-mono text-cyan-400">.{rootDomain}</span>{" "}
              subdomain in seconds.
            </h1>

            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Built for University of Computer Studies, Pyay students. Map your
              Vercel, Netlify, GitHub Pages, or Cloudflare Pages portfolio to a
              clean custom subdomain powered by Cloudflare Edge and Gcore CDN.
            </p>

            <div className="mt-8">
              <SubdomainChecker rootDomain={rootDomain} />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-md bg-cyan-400 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-cyan-300"
              >
                Open Student Console
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/showcase"
                className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-[#18181b] px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-900"
              >
                Browse showcase
              </Link>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <EdgeProxyVisualizer rootDomain={rootDomain} />
          </div>
        </section>

        <PlatformsMarquee />

        <section className="mt-16 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-800 bg-[#18181b]/60 p-5">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              Active Subdomains
            </p>
            <p className="mt-2 font-mono text-3xl font-semibold text-cyan-400">
              {stats.activeSubdomains.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-[#18181b]/60 p-5">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              Registered Students
            </p>
            <p className="mt-2 font-mono text-3xl font-semibold text-zinc-100">
              {stats.totalStudents.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-[#18181b]/60 p-5">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              Total Portfolio Views
            </p>
            <p className="mt-2 font-mono text-3xl font-semibold text-emerald-400">
              {stats.totalViews.toLocaleString()}
            </p>
          </div>
        </section>

        <section className="mt-20">
          <p className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            How it works
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
            Live in three steps
          </h2>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-zinc-800 bg-[#18181b]/40 p-5">
              <span className="font-mono text-xs text-cyan-400">01</span>
              <h3 className="mt-2 text-sm font-medium text-zinc-100">
                Sign in with Google
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                Authenticate in one click and optionally link your GitHub
                profile for the showcase card.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#18181b]/40 p-5">
              <span className="font-mono text-xs text-cyan-400">02</span>
              <h3 className="mt-2 text-sm font-medium text-zinc-100">
                Claim & verify your origin
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                Pick an available subdomain and point it to your live Vercel,
                Netlify, GitHub Pages, or Cloudflare Pages URL.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#18181b]/40 p-5">
              <span className="font-mono text-xs text-emerald-400">03</span>
              <h3 className="mt-2 text-sm font-medium text-zinc-100">
                Share worldwide
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                Edge KV cache updates immediately so your site goes live on{" "}
                <code className="font-mono text-xs text-zinc-300">
                  .{rootDomain}
                </code>{" "}
                with built-in view analytics.
              </p>
            </div>
          </div>
        </section>

        <BuilderShowcase rootDomain={rootDomain} />

        <section className="mt-20 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-800 bg-[#18181b]/60 p-5">
            <Zap className="h-4 w-4 text-cyan-400" />
            <h2 className="mt-3 text-sm font-medium text-zinc-100">
              Zero-Redirect Edge Proxy
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
              KV-cached routing keeps your custom{" "}
              <code className="font-mono text-xs text-zinc-300">
                *.{rootDomain}
              </code>{" "}
              URL intact with rewritten headers and redirects.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#18181b]/60 p-5">
            <Globe className="h-4 w-4 text-emerald-400" />
            <h2 className="mt-3 text-sm font-medium text-zinc-100">
              ISP-Friendly Delivery
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
              Fronted by Gcore Wildcard CDN so portfolios stay fast and
              accessible across MPT, ATOM, Ooredoo, and local fiber.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#18181b]/60 p-5">
            <Layers className="h-4 w-4 text-cyan-400" />
            <h2 className="mt-3 text-sm font-medium text-zinc-100">
              Origin Verification
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
              Whitelisted HTTPS deployments only, with live availability checks
              and non-blocking daily view analytics.
            </p>
          </div>
        </section>

        <section className="mt-20">
          <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
            FAQ
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
            Common questions
          </h2>

          <InteractiveFaq items={faqs} />
        </section>

        <footer className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 pt-6 text-xs text-zinc-500">
          <div className="flex items-center gap-2 font-mono">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>UCSPyaySpace · {rootDomain}</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/showcase" className="transition hover:text-zinc-300">
              Showcase
            </Link>
            <Link href="/privacy" className="transition hover:text-zinc-300">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-zinc-300">
              Terms of Service
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
