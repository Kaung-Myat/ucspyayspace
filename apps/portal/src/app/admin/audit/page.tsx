import { getAdminAuditLogs } from "@/lib/admin-modules";

export const dynamic = "force-dynamic";

function formatDateTime(unixSec: number): string {
  if (!unixSec) return "—";
  return new Date(unixSec * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function actionColor(action: string): string {
  if (action.includes("delete") || action.includes("suspend")) {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }
  if (action.includes("feature") || action.includes("sync_kv")) {
    return "border-cyan-500/30 bg-cyan-500/10 text-cyan-300";
  }
  if (action.includes("create") || action.includes("health_check")) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  }
  return "border-zinc-700 bg-zinc-800 text-zinc-300";
}

export default async function AdminAuditPage() {
  const { logs, migrationNeeded } = await getAdminAuditLogs();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          Audit Log
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Recent administrative actions across users, subdomains, Edge KV, R2 storage, and announcements.
        </p>
      </div>

      {migrationNeeded && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Apply D1 migration{" "}
          <code className="font-mono text-amber-100">0004_admin_modules.sql</code>{" "}
          to enable persistent audit logging.
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/50">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-zinc-800 bg-zinc-950/60 text-[11px] uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Time</th>
              <th className="px-4 py-3 font-medium">Admin</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Target</th>
              <th className="px-4 py-3 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                  No audit events recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="transition hover:bg-zinc-900/80">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-zinc-400">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-zinc-200">{log.actorEmail}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${actionColor(log.action)}`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                    {log.targetType}
                    {log.targetId ? `:${log.targetId.slice(0, 8)}` : ""}
                  </td>
                  <td className="max-w-[280px] truncate px-4 py-3 font-mono text-[10px] text-zinc-500" title={log.detailsJson ?? ""}>
                    {log.detailsJson ?? "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
