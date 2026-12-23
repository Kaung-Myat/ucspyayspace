import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRootDomain } from "@/lib/env";
import {
  createDefaultContent,
  DEFAULT_GRAPH,
  getPortfolioByUserId,
} from "@/lib/portfolio";
import { getUserSubdomains } from "@/lib/subdomains";
import { PortfolioBuilder } from "@/components/portfolio-builder";

export const dynamic = "force-dynamic";

export default async function BuilderPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/dashboard/builder");
  }
  const userId = session.user.id;

  const [existing, subdomains, rootDomain] = await Promise.all([
    getPortfolioByUserId(userId),
    getUserSubdomains(userId),
    getRootDomain(),
  ]);

  const initialPortfolio = existing
    ? {
        id: existing.id,
        subdomainId: existing.subdomainId,
        template: existing.template,
        graph: existing.graph,
        content: existing.content,
        isPublished: existing.isPublished,
      }
    : {
        id: null,
        subdomainId: subdomains[0]?.id ?? null,
        template: "minimal-dark" as const,
        graph: DEFAULT_GRAPH,
        content: createDefaultContent({
          name: session.user.name,
          email: session.user.email,
          avatarUrl: session.user.image,
        }),
        isPublished: false,
      };

  return (
    <PortfolioBuilder
      initialPortfolio={initialPortfolio}
      subdomains={subdomains.map((s) => ({
        id: s.id,
        subdomain: s.subdomain,
        status: s.status,
      }))}
      rootDomain={rootDomain}
    />
  );
}
