import { getAdminR2Assets } from "@/lib/admin-modules";
import { AdminAssetsManager } from "@/components/admin-assets-manager";

export const dynamic = "force-dynamic";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default async function AdminAssetsPage() {
  const { assets, totalBytes, orphanCount, byCategory } = await getAdminR2Assets();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          R2 Assets &amp; Storage
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Inspect uploaded portfolio media in Cloudflare R2, detect orphaned files, and free storage safely.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Total Storage (Latest 250)
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-cyan-300">
            {formatBytes(totalBytes)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Asset Count
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-zinc-100">
            {assets.length}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">
            Likely Orphans
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-300">
            {orphanCount}
          </p>
        </div>
      </div>

      {byCategory.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {byCategory.map((c) => (
            <div
              key={c.category}
              className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-xs"
            >
              <span className="font-mono uppercase text-zinc-400">
                {c.category}
              </span>
              <span className="mx-2 text-zinc-700">|</span>
              <span className="font-mono text-zinc-100">{c.count} files</span>
              <span className="ml-2 font-mono text-zinc-500">
                ({formatBytes(c.bytes)})
              </span>
            </div>
          ))}
        </div>
      )}

      <AdminAssetsManager initialAssets={assets} />
    </div>
  );
}
