"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  ClipboardList,
  HardDrive,
  KeyRound,
  Megaphone,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: Activity, exact: true },
  { href: "/admin/users", label: "Users", icon: Users, exact: false },
  { href: "/admin/insights", label: "Insights", icon: BarChart3, exact: false },
  { href: "/admin/showcase", label: "Showcase & Ops", icon: Sparkles, exact: false },
  { href: "/admin/moderation", label: "Moderation", icon: ShieldAlert, exact: false },
  { href: "/admin/assets", label: "R2 Assets", icon: HardDrive, exact: false },
  { href: "/admin/keywords", label: "Keywords", icon: KeyRound, exact: false },
  { href: "/admin/audit", label: "Audit Log", icon: ClipboardList, exact: false },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone, exact: false },
] as const;

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="mt-6 flex-1 space-y-1 text-sm">
      {ADMIN_NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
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
            <Icon
              className={`h-4 w-4 ${active ? "text-emerald-400" : "text-zinc-500"}`}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminMobileNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 overflow-x-auto border-b border-zinc-800 px-4 py-2 md:hidden">
      {ADMIN_NAV_ITEMS.map(({ href, label, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              active
                ? "bg-[#18181b] text-emerald-300"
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
