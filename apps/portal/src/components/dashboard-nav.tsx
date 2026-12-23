"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Code2, Globe, LayoutDashboard, Mail, Settings, Workflow } from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/subdomains", label: "Subdomains", icon: Globe, exact: false },
  { href: "/dashboard/builder", label: "Builder", icon: Workflow, exact: false },
  { href: "/dashboard/mail", label: "Mail", icon: Mail, exact: false },
  { href: "/dashboard/insights", label: "Insights", icon: BarChart3, exact: false },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, exact: false },
  { href: "/dashboard/developers", label: "Developers", icon: Code2, exact: false },
] as const;

export function DashboardNav() {
  const pathname = usePathname();

  return (
    <nav className="mt-6 flex-1 space-y-1 text-sm">
      {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 transition ${
              active
                ? "bg-[#18181b] text-zinc-100"
                : "text-zinc-400 hover:bg-[#18181b]/50 hover:text-zinc-200"
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? "text-cyan-400" : "text-zinc-500"}`} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardMobileNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 overflow-x-auto border-b border-zinc-800 px-4 py-2 md:hidden">
      {NAV_ITEMS.map(({ href, label, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              active
                ? "bg-[#18181b] text-cyan-300"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
