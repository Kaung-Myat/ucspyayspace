"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import { useConfirm } from "@/components/confirm-dialog";
import type { ConnectedAppItem } from "@/lib/oauth";

function formatDate(unixSeconds: number): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(unixSeconds * 1000));
  } catch {
    return "";
  }
}

export function ConnectedAppsManager() {
  const confirm = useConfirm();
  const [apps, setApps] = useState<ConnectedAppItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/settings/connected-apps", {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          apps?: ConnectedAppItem[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Failed to load connected apps.");
          return;
        }
        setApps(data.apps ?? []);
      } catch {
        if (active) setError("Network error while loading connected apps.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleRevoke(app: ConnectedAppItem) {
    const ok = await confirm({
      title: "Revoke App Access",
      highlight: app.name,
      description: `Revoke "${app.name}" from accessing your UCSPyaySpace account? Active access and refresh tokens will be invalidated immediately.`,
      confirmLabel: "Revoke Access",
      cancelLabel: "Cancel",
      variant: "danger",
    });
    if (!ok) return;

    setBusyId(app.client_id);
    setError(null);
    try {
      const res = await fetch(
        `/api/settings/connected-apps/${encodeURIComponent(app.client_id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Failed to revoke access.");
        return;
      }
      setApps((prev) => prev.filter((item) => item.client_id !== app.client_id));
    } catch {
      setError("Network error while revoking access.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-[#18181b]">
      <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-cyan-400" />
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Connected Apps
            </h2>
            <p className="text-xs text-zinc-400">
              Third-party apps you&apos;ve authorized with Sign in with
              UCSPyaySpace.
            </p>
          </div>
        </div>
        {!loading && (
          <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
            {apps.length}
          </span>
        )}
      </div>

      {error && (
        <div className="mx-5 mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 px-5 py-10 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
          Loading connected apps...
        </div>
      ) : apps.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-xs font-medium text-zinc-300">
            No connected apps yet
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            When you sign in to a third-party app with UCSPyaySpace, it will
            appear here so you can revoke access anytime.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-800">
          {apps.map((app) => {
            const initial = (app.name.trim().slice(0, 1) || "A").toUpperCase();
            return (
              <div
                key={app.client_id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {app.logo_url ? (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={app.logo_url}
                        alt={app.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-sm font-semibold text-cyan-300">
                      {initial}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {app.name}
                      </p>
                      <span className="text-[11px] text-zinc-500">
                        Authorized {formatDate(app.granted_at)}
                      </span>
                    </div>

                    {app.homepage_url && (
                      <a
                        href={app.homepage_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 transition hover:text-cyan-400"
                      >
                        {app.homepage_url}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {app.scopes.map((scope) => (
                        <span
                          key={scope}
                          className="rounded border border-zinc-700/80 bg-[#09090b] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                        >
                          {scope}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyId === app.client_id}
                  onClick={() => handleRevoke(app)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyId === app.client_id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldOff className="h-3.5 w-3.5" />
                  )}
                  Revoke
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
