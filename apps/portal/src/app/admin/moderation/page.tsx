import { getAllSubdomainsForAdmin } from "@/lib/admin";
import { getRootDomain } from "@/lib/env";
import { AdminModerationTable } from "@/components/admin-moderation-table";

export const dynamic = "force-dynamic";

export default async function AdminModerationPage() {
  const [rows, rootDomain] = await Promise.all([
    getAllSubdomainsForAdmin(),
    getRootDomain(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Moderation & Kill-Switch
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Suspend or restore any subdomain instantly. Changes write to D1 and
          sync Edge KV in under a second.
        </p>
      </div>

      <AdminModerationTable initialRows={rows} rootDomain={rootDomain} />
    </div>
  );
}
