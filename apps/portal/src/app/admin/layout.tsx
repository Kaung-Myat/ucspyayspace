import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAdminHost } from "@/lib/env";
import { SignOutButton } from "@/components/sign-out-button";
import { AdminMobileNav, AdminNav } from "@/components/admin-nav";
import { CollapsibleSidebarShell } from "@/components/collapsible-sidebar-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/");
  }
  if (session.user.role !== "admin") {
    redirect("/unauthorized");
  }

  const adminHost = await getAdminHost();

  return (
    <CollapsibleSidebarShell
      storageKey="ucspyayspace:admin-sidebar"
      widthClass="md:w-64"
      sidebarContent={
        <>
          <div className="flex items-center gap-2.5 px-2 py-1.5">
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
                Admin Command
              </p>
              <p className="truncate font-mono text-[11px] text-zinc-500">
                {adminHost}
              </p>
            </div>
          </div>

          <AdminNav />

          <div className="space-y-3 border-t border-zinc-800 pt-4">
            <div className="px-2">
              <p className="truncate text-xs font-medium text-zinc-200">
                {session.user.email}
              </p>
              <p className="font-mono text-[11px] text-emerald-400">
                role: {session.user.role}
              </p>
            </div>
            <SignOutButton />
          </div>
        </>
      }
      headerCenter={
        <span className="font-mono text-xs text-zinc-400">{adminHost}</span>
      }
      headerRight={
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-400">
          Admin Verified
        </span>
      }
      mobileNav={<AdminMobileNav />}
    >
      {children}
    </CollapsibleSidebarShell>
  );
}
