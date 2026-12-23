import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getOAuthIssuer, listUserOAuthClients } from "@/lib/oauth";
import { DeveloperAppsClient } from "@/components/developer-apps-client";

export const dynamic = "force-dynamic";

export default async function DevelopersPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin?callbackUrl=/dashboard/developers");
  }

  const [{ clients, migrationNeeded, upgradeMigrationNeeded }, issuer] =
    await Promise.all([
      listUserOAuthClients(session.user.id),
      getOAuthIssuer(),
    ]);

  return (
    <DeveloperAppsClient
      initialClients={clients}
      issuer={issuer}
      migrationNeeded={migrationNeeded}
      upgradeMigrationNeeded={upgradeMigrationNeeded}
    />
  );
}
