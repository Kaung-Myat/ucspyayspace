import { getReservedKeywords } from "@/lib/admin";
import { AdminKeywordsManager } from "@/components/admin-keywords-manager";

export const dynamic = "force-dynamic";

export default async function AdminKeywordsPage() {
  const keywords = await getReservedKeywords();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Reserved Keywords
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Block system, university, or brand subdomains from being claimed by
          students.
        </p>
      </div>

      <AdminKeywordsManager initialKeywords={keywords} />
    </div>
  );
}
