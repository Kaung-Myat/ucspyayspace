"use client";

import { useState } from "react";
import { Globe, ShieldCheck } from "lucide-react";
import { SettingsManager } from "@/components/settings-manager";
import { ConnectedAppsManager } from "@/components/connected-apps-manager";
import type { SubdomainRecord } from "@/lib/subdomains";

type SettingsTab = "subdomains" | "connected-apps";

interface SettingsTabsClientProps {
  initialItems: SubdomainRecord[];
  rootDomain: string;
  initialTab?: SettingsTab;
}

export function SettingsTabsClient({
  initialItems,
  rootDomain,
  initialTab = "subdomains",
}: SettingsTabsClientProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  function selectTab(tab: SettingsTab) {
    setActiveTab(tab);
    try {
      const url = new URL(window.location.href);
      if (tab === "subdomains") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", tab);
      }
      window.history.replaceState(null, "", url.toString());
    } catch {
      // ignore history errors
    }
  }

  return (
    <div className="space-y-5">
      {/* Tab Bar */}
      <div className="inline-flex rounded-lg border border-zinc-800 bg-[#09090b] p-1">
        <button
          type="button"
          onClick={() => selectTab("subdomains")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition ${
            activeTab === "subdomains"
              ? "bg-zinc-800 text-cyan-300 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          Subdomains
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
              activeTab === "subdomains"
                ? "bg-cyan-500/15 text-cyan-300"
                : "bg-zinc-800/80 text-zinc-400"
            }`}
          >
            {initialItems.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => selectTab("connected-apps")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition ${
            activeTab === "connected-apps"
              ? "bg-zinc-800 text-cyan-300 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Connected Apps
        </button>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === "subdomains" ? (
          <SettingsManager initialItems={initialItems} rootDomain={rootDomain} />
        ) : (
          <ConnectedAppsManager />
        )}
      </div>
    </div>
  );
}
