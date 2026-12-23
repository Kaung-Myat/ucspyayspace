import { getRootDomain } from "@/lib/env";
import { getOAuthIssuer } from "@/lib/oauth";
import { OAuthDocsClient } from "@/components/oauth-docs-client";

export const dynamic = "force-dynamic";

export default async function OAuthDocsPage() {
  const [issuer, rootDomain] = await Promise.all([
    getOAuthIssuer(),
    getRootDomain(),
  ]);

  return <OAuthDocsClient issuer={issuer} rootDomain={rootDomain} />;
}
