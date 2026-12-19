import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { getRootDomain } from "@/lib/env";
import { getShowcaseData } from "@/lib/showcase";
import { ShowcaseDirectory } from "@/components/showcase-directory";

export const dynamic = "force-dynamic";

export default async function ShowcasePage() {
  const [rootDomain, showcase] = await Promise.all([
    getRootDomain(),
    getShowcaseData(),
  ]);

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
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
            href="/dashboard"
            className="rounded-md border border-zinc-800 bg-[#18181b] px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            Student Console
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-400">
              <Compass className="h-4 w-4" />
              Student Showcase
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50">
              Portfolios built at UCSPyay
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Public directory of student developer sites hosted on{" "}
              <code className="font-mono text-xs text-zinc-300">
                *.{rootDomain}
              </code>
              .
            </p>
          </div>

          <span className="rounded-full border border-zinc-800 bg-[#18181b] px-3 py-1 font-mono text-xs text-zinc-400">
            {showcase.items.length} listed
          </span>
        </div>

        <div className="mt-8">
          <ShowcaseDirectory
            items={showcase.items}
            years={showcase.years}
            techTags={showcase.techTags}
            rootDomain={rootDomain}
          />
        </div>
      </main>
    </div>
  );
}
