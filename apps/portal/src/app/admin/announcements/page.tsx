import { getAnnouncements } from "@/lib/admin-modules";
import { AdminAnnouncementsManager } from "@/components/admin-announcements-manager";

export const dynamic = "force-dynamic";

export default async function AdminAnnouncementsPage() {
  const { items, migrationNeeded } = await getAnnouncements();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          Console Announcements
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Broadcast maintenance notices, release notes, or platform alerts directly inside the Student Console.
        </p>
      </div>

      <AdminAnnouncementsManager
        initialItems={items}
        migrationNeeded={migrationNeeded}
      />
    </div>
  );
}
