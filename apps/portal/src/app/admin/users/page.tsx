import { getAdminUsers } from "@/lib/admin-modules";
import { getRootDomain } from "@/lib/env";
import { AdminUsersManager } from "@/components/admin-users-manager";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [{ users, migrationNeeded }, rootDomain] = await Promise.all([
    getAdminUsers(),
    getRootDomain(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          User Management
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage student accounts, subdomain quota overrides, roles, and instant
          edge-KV account suspension.
        </p>
      </div>

      <AdminUsersManager
        initialUsers={users}
        rootDomain={rootDomain}
        migrationNeeded={migrationNeeded}
      />
    </div>
  );
}
