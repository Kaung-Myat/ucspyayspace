"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search, Shield, ShieldOff } from "lucide-react";
import type { AdminUserRow } from "@/lib/admin-modules";

export function AdminUsersManager({
  initialUsers,
  rootDomain,
  migrationNeeded,
}: {
  initialUsers: AdminUserRow[];
  rootDomain: string;
  migrationNeeded: boolean;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "student" | "admin">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter !== "all" && u.accountStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.name ?? "").toLowerCase().includes(q) ||
        u.subdomains.some((s) => s.subdomain.toLowerCase().includes(q))
      );
    });
  }, [users, query, roleFilter, statusFilter]);

  async function patchUser(
    id: string,
    payload: {
      subdomainQuota?: number;
      role?: "student" | "admin";
      accountStatus?: "active" | "suspended";
    },
    successMsg: string,
  ) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback(data.error ?? "Update failed");
        return;
      }
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== id) return u;
          return {
            ...u,
            subdomainQuota: payload.subdomainQuota ?? u.subdomainQuota,
            role: payload.role ?? u.role,
            accountStatus: payload.accountStatus ?? u.accountStatus,
            subdomains:
              payload.accountStatus !== undefined
                ? u.subdomains.map((s) => ({
                    ...s,
                    status:
                      payload.accountStatus === "suspended"
                        ? "suspended"
                        : "active",
                  }))
                : u.subdomains,
          };
        }),
      );
      setFeedback(successMsg);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {migrationNeeded && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Run <code className="font-mono">migrations/0004_admin_modules.sql</code> on D1 to enable quota overrides, account suspension, and last-login tracking.
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-zinc-700 bg-[#18181b] px-4 py-2 text-xs text-cyan-300">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search email, name, or subdomain..."
            className="w-full rounded-md border border-zinc-800 bg-[#09090b] py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as "all" | "student" | "admin")}
          className="rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 text-xs text-zinc-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">All roles</option>
          <option value="student">Students</option>
          <option value="admin">Admins</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "active" | "suspended")
          }
          className="rounded-md border border-zinc-800 bg-[#09090b] px-3 py-2 text-xs text-zinc-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">All status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b]/70">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 bg-[#09090b]/60 text-[11px] uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Subdomains</th>
                <th className="px-4 py-3">Quota</th>
                <th className="px-4 py-3">Views</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                filtered.map((user) => {
                  const isOpen = expandedId === user.id;
                  const busy = busyId === user.id;
                  return (
                    <>
                      <tr key={user.id} className="hover:bg-[#18181b]">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : user.id)}
                            className="flex items-center gap-2 text-left"
                          >
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                            )}
                            <div>
                              <p className="font-medium text-zinc-100">
                                {user.name || user.email}
                              </p>
                              <p className="font-mono text-[11px] text-zinc-500">
                                {user.email}
                              </p>
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                              user.role === "admin"
                                ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                : "border border-zinc-700 bg-zinc-900 text-zinc-400"
                            }`}
                          >
                            {user.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                              user.accountStatus === "suspended"
                                ? "border border-red-500/30 bg-red-500/10 text-red-300"
                                : "border border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                            }`}
                          >
                            {user.accountStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-zinc-300">
                          {user.subdomains.length}
                        </td>
                        <td className="px-4 py-3">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy || user.subdomainQuota <= 0}
                              onClick={() =>
                                patchUser(
                                  user.id,
                                  { subdomainQuota: user.subdomainQuota - 1 },
                                  `Quota updated for ${user.email}`,
                                )
                              }
                              className="rounded border border-zinc-700 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300 hover:border-cyan-500 disabled:opacity-40"
                            >
                              -
                            </button>
                            <span className="w-6 text-center font-mono text-zinc-100">
                              {user.subdomainQuota}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                patchUser(
                                  user.id,
                                  { subdomainQuota: user.subdomainQuota + 1 },
                                  `Quota updated for ${user.email}`,
                                )
                              }
                              className="rounded border border-zinc-700 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300 hover:border-cyan-500 disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-cyan-400">
                          {user.totalViews.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                patchUser(
                                  user.id,
                                  {
                                    role: user.role === "admin" ? "student" : "admin",
                                  },
                                  `Role updated for ${user.email}`,
                                )
                              }
                              title="Toggle role"
                              className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#09090b] px-2 py-1 text-[11px] text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-40"
                            >
                              <Shield className="h-3 w-3" />
                              {user.role === "admin" ? "Demote" : "Make Admin"}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                patchUser(
                                  user.id,
                                  {
                                    accountStatus:
                                      user.accountStatus === "suspended"
                                        ? "active"
                                        : "suspended",
                                  },
                                  `${user.email} marked ${
                                    user.accountStatus === "suspended"
                                      ? "active"
                                      : "suspended"
                                  } (KV synced)`,
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] disabled:opacity-40 ${
                                user.accountStatus === "suspended"
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                                  : "border-red-500/40 bg-red-500/10 text-red-300"
                              }`}
                            >
                              <ShieldOff className="h-3 w-3" />
                              {user.accountStatus === "suspended"
                                ? "Restore"
                                : "Suspend"}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={`${user.id}-subs`} className="bg-[#09090b]/80">
                          <td colSpan={7} className="px-8 py-3">
                            {user.subdomains.length === 0 ? (
                              <p className="text-[11px] text-zinc-500">
                                No subdomains claimed yet.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {user.subdomains.map((s) => (
                                  <div
                                    key={s.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800 bg-[#18181b]/70 px-3 py-2 text-[11px]"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-cyan-400">
                                        {s.subdomain}.{rootDomain}
                                      </span>
                                      <span className="rounded border border-zinc-700 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-300">
                                        {s.mode}
                                      </span>
                                      <span className="rounded border border-zinc-700 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                                        {s.status}
                                      </span>
                                    </div>
                                    <span className="font-mono text-zinc-400">
                                      {s.totalViews.toLocaleString()} views
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
