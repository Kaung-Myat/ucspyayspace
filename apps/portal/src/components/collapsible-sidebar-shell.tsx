"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

interface CollapsibleSidebarShellProps {
  /** LocalStorage key so Student and Admin sidebars remember state independently. */
  storageKey: string;
  /** Desktop sidebar width class when expanded (e.g. "md:w-60" or "md:w-64"). */
  widthClass?: string;
  sidebarContent: React.ReactNode;
  headerCenter?: React.ReactNode;
  headerRight?: React.ReactNode;
  mobileNav?: React.ReactNode;
  children: React.ReactNode;
}

export function CollapsibleSidebarShell({
  storageKey,
  widthClass = "md:w-60",
  sidebarContent,
  headerCenter,
  headerRight,
  mobileNav,
  children,
}: CollapsibleSidebarShellProps) {
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "0") setDesktopOpen(false);
    } catch {
      // Ignore storage access errors in private browsing.
    }
  }, [storageKey]);

  // Auto-close mobile drawer whenever the user navigates to a new route.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock background scroll & support Escape key while mobile drawer is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  function toggleDesktop() {
    setDesktopOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(storageKey, next ? "1" : "0");
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  const isDesktopOpen = mounted ? desktopOpen : true;

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden shrink-0 flex-col overflow-hidden bg-[#09090b] transition-all duration-200 ease-out md:sticky md:top-0 md:flex md:h-screen ${
          isDesktopOpen
            ? `${widthClass} border-r border-zinc-800 opacity-100`
            : "w-0 border-r-0 opacity-0 pointer-events-none"
        }`}
        aria-hidden={!isDesktopOpen}
      >
        <div
          className={`flex h-full flex-col overflow-y-auto p-4 ${
            widthClass === "md:w-64" ? "w-64" : "w-60"
          }`}
        >
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-zinc-800 bg-[#09090b] p-4 shadow-2xl shadow-black/70">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-800 bg-[#18181b] text-zinc-400 transition hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex h-full flex-col overflow-y-auto pr-8">
              {sidebarContent}
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-800 bg-[#09090b]/90 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Desktop toggle */}
            <button
              type="button"
              onClick={toggleDesktop}
              title={isDesktopOpen ? "Hide sidebar" : "Show sidebar"}
              aria-label={isDesktopOpen ? "Hide sidebar" : "Show sidebar"}
              aria-expanded={isDesktopOpen}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-[#18181b]/70 text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 md:inline-flex"
            >
              {isDesktopOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>

            {/* Mobile drawer trigger */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-[#18181b]/70 text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 md:hidden"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>

            <div className="min-w-0 truncate">{headerCenter}</div>
          </div>
          <div className="flex shrink-0 items-center gap-3">{headerRight}</div>
        </header>
        {mobileNav}
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
