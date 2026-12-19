import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getRootDomain } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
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
            href="/terms"
            className="text-xs text-zinc-400 transition hover:text-zinc-100"
          >
            Terms of Service
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Legal
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-50">
          Privacy Policy
        </h1>
        <p className="mt-2 font-mono text-xs text-zinc-500">
          Last updated: December 18, 2026
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-zinc-300">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              1. Overview
            </h2>
            <p className="text-zinc-400">
              UCSPyaySpace (<span className="font-mono text-zinc-300">{rootDomain}</span>)
              provides custom student subdomains and a public portfolio showcase
              for University of Computer Studies, Pyay students. This policy
              explains what information we collect and how we use it.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              2. Information We Collect
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>
                <span className="text-zinc-200">Account data (Google OAuth):</span>{" "}
                When you sign in with Google, we receive your name, email
                address, and profile avatar URL strictly to create and identify
                your UCSPyaySpace account.
              </li>
              <li>
                <span className="text-zinc-200">Optional GitHub username:</span>{" "}
                Only stored if you choose to link a GitHub account.
              </li>
              <li>
                <span className="text-zinc-200">Subdomain configuration:</span>{" "}
                Your chosen subdomain name, target origin URL, portfolio title,
                academic year, tech stack tags, optional thumbnail URL, and
                showcase visibility preference.
              </li>
              <li>
                <span className="text-zinc-200">Aggregate traffic metrics:</span>{" "}
                Our edge router counts page views per subdomain per day and
                stores only the referrer origin (or campaign tag) for the
                Student Console Insights view. We do not sell visitor data or
                run third-party ad trackers.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              3. How We Use Your Information
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-zinc-400">
              <li>Authenticate you into the Student Console and enforce access control.</li>
              <li>Route requests from your claimed <span className="font-mono text-zinc-300">*.{rootDomain}</span> subdomain to your verified origin deployment.</li>
              <li>Display your portfolio card on the public <span className="font-mono text-zinc-300">/showcase</span> directory when showcase visibility is enabled.</li>
              <li>Monitor origin health (HTTP status checks) and prevent abuse of the platform.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              4. Data Storage & Security
            </h2>
            <p className="text-zinc-400">
              Account and subdomain records are stored on Cloudflare D1 and
              cached on Cloudflare Workers KV solely for low-latency routing.
              Authentication uses encrypted JWT session cookies, and all traffic
              is served over HTTPS.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              5. Your Choices & Deletion
            </h2>
            <p className="text-zinc-400">
              You can hide your site from the public showcase, pause it in
              maintenance mode, or delete your subdomain anytime from the
              Student Console. Deleting a subdomain immediately purges it from
              edge routing.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              6. Contact
            </h2>
            <p className="text-zinc-400">
              For privacy questions or account/data removal requests, reach out
              to{" "}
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
