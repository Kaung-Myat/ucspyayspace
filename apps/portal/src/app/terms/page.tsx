import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getRootDomain } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const rootDomain = await getRootDomain();

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-zinc-100"
          >
            <ArrowLeft className="h-4 w-4" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="UCSPyaySpace"
              width={22}
              height={22}
              className="h-[22px] w-[22px] shrink-0 rounded ring-1 ring-zinc-800"
            />
            <span className="font-mono">{rootDomain}</span>
          </Link>
          <Link
            href="/privacy"
            className="text-xs text-zinc-400 transition hover:text-zinc-100"
          >
            Privacy Policy
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Legal
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-50">
          Terms of Service
        </h1>
        <p className="mt-2 font-mono text-xs text-zinc-500">
          Last updated: December 18, 2026
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-zinc-300">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              1. Acceptance of Terms
            </h2>
            <p className="text-zinc-400">
              By signing in to UCSPyaySpace or claiming a subdomain under{" "}
              <span className="font-mono text-zinc-300">*.{rootDomain}</span>,
              you agree to these Terms of Service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              2. Eligibility & Supported Origins
            </h2>
            <p className="text-zinc-400">
              Subdomains are intended for student portfolios, projects, and
              developer profiles. Target origin URLs must use HTTPS and be
              hosted on approved platforms:{" "}
              <span className="font-mono text-zinc-300">*.vercel.app</span>,{" "}
              <span className="font-mono text-zinc-300">*.netlify.app</span>,{" "}
              <span className="font-mono text-zinc-300">*.github.io</span>, or{" "}
              <span className="font-mono text-zinc-300">*.pages.dev</span>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              3. Acceptable Use
            </h2>
            <p className="text-zinc-400">You agree not to use UCSPyaySpace to:</p>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>Host phishing pages, malware, scams, or impersonate university staff, departments, or other students.</li>
              <li>Distribute unlawful, abusive, or copyrighted material without permission.</li>
              <li>Attempt to bypass subdomain reservations, rate limits, or origin whitelists.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              4. Moderation & Suspension
            </h2>
            <p className="text-zinc-400">
              Platform administrators may reserve official keywords, suspend
              subdomains that violate these terms (returning HTTP 403), or
              remove inactive entries when necessary to protect the community
              and domain reputation.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              5. Service Availability
            </h2>
            <p className="text-zinc-400">
              UCSPyaySpace is provided as a free community service on an
              &ldquo;as-is&rdquo; basis without uptime guarantees. Always keep
              your primary project deployed on your underlying hosting provider.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              6. Contact
            </h2>
            <p className="text-zinc-400">
              To report abuse or ask questions about these terms, email{" "}
              <a
                href="mailto:kaungmyatthuu.dev@gmail.com"
                className="font-mono text-cyan-400 hover:underline"
              >
                kaungmyatthuu.dev@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
