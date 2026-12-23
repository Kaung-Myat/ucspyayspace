import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRootDomain } from "@/lib/env";
import { SignOutButton } from "@/components/sign-out-button";
import { DashboardMobileNav, DashboardNav } from "@/components/dashboard-nav";
import { CollapsibleSidebarShell } from "@/components/collapsible-sidebar-shell";
import { getActiveAnnouncements } from "@/lib/admin-modules";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/dashboard");
  }

  const [rootDomain, announcements] = await Promise.all([
    getRootDomain(),
    getActiveAnnouncements(),
  ]);

  return (
    <CollapsibleSidebarShell
      storageKey="ucspyayspace:dashboard-sidebar"
      widthClass="md:w-60"
      sidebarContent={
        <>
          <Link href="/" className="flex items-center gap-2.5 px-2 py-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="UCSPyaySpace"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-md ring-1 ring-zinc-800"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-zinc-100">
                Student Console
              </p>
              <p className="truncate font-mono text-[11px] text-zinc-500">
                {rootDomain}
              </p>
            </div>
          </Link>

          <DashboardNav />

          <div className="space-y-3 border-t border-zinc-800 pt-4">
            <div className="px-2">
              <p className="truncate text-xs font-medium text-zinc-200">
                {session.user.name ?? session.user.email}
              </p>
              <p className="truncate font-mono text-[11px] text-zinc-500">
                role: {session.user.role}
              </p>
            </div>
            <SignOutButton />
          </div>
        </>
      }
      headerCenter={
        <span className="font-mono text-xs text-zinc-400">
          {rootDomain}/dashboard
        </span>
      }
      headerRight={
        <>
          <Link
            href="/showcase"
            className="hidden text-xs text-zinc-400 transition hover:text-zinc-100 sm:inline"
          >
            Showcase
          </Link>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-400">
            Authenticated
          </span>
        </>
      }
      mobileNav={<DashboardMobileNav />}
    >
      {announcements.length > 0 && (
        <div className="mb-4 space-y-2">
          {announcements.map((a) => (
            <div
              key={a.id}
              className={`rounded-lg border px-4 py-2.5 text-xs ${
                a.level === "warning"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                  : a.level === "success"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                    : "border-cyan-500/30 bg-cyan-500/10 text-cyan-200"
              }`}
            >
              <span className="font-semibold">{a.title}:</span>{" "}
              <span className="opacity-90">{a.body}</span>
            </div>
          ))}
        </div>
      )}
      {children}
    </CollapsibleSidebarShell>
  );
}
