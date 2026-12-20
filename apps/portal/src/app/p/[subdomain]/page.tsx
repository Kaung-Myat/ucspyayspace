import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRootDomain } from "@/lib/env";
import { getPublishedPortfolioBySubdomain } from "@/lib/portfolio";
import { PortfolioRenderer } from "@/components/portfolio-renderer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subdomain: string }>;
}): Promise<Metadata> {
  const { subdomain } = await params;
  const [data, rootDomain] = await Promise.all([
    getPublishedPortfolioBySubdomain(subdomain),
    getRootDomain(),
  ]);
  if (!data) {
    return { title: "Portfolio Not Found" };
  }
  const { content, subdomainName } = data.portfolio
    ? { content: data.portfolio.content, subdomainName: data.subdomainName }
    : { content: null, subdomainName: subdomain };
  const seo = content?.seo;
  const title =
    seo?.title?.trim() ||
    `${content?.profile.displayName || subdomainName} — Portfolio`;
  const description =
    seo?.description?.trim() ||
    content?.profile.headline ||
    content?.profile.bio ||
    `Developer portfolio hosted on ${subdomainName}.${rootDomain}`;
  const rawOgImage =
    seo?.ogImageUrl?.trim() || content?.profile.avatarUrl?.trim() || "";
  const pageUrl = `https://${subdomainName}.${rootDomain}`;
  const ogImage = rawOgImage
    ? /^https?:\/\//i.test(rawOgImage)
      ? rawOgImage
      : `${pageUrl}${rawOgImage.startsWith("/") ? "" : "/"}${rawOgImage}`
    : undefined;

  return {
    metadataBase: new URL(pageUrl),
    title,
    description,
    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      title,
      description,
      url: pageUrl,
      siteName: "UCSPyaySpace",
      type: "website",
      images: ogImage ? [{ url: ogImage, alt: title }] : undefined,
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default async function PublicPortfolioPage({
  params,
}: {
  params: Promise<{ subdomain: string }>;
}) {
  const { subdomain } = await params;
  const [data, rootDomain] = await Promise.all([
    getPublishedPortfolioBySubdomain(subdomain),
    getRootDomain(),
  ]);

  if (!data) {
    notFound();
  }

  if (data.status === "maintenance") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-6 text-zinc-100">
        <div className="max-w-md space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
          <span className="inline-block rounded-full border border-yellow-500/40 px-3 py-1 font-mono text-[11px] text-yellow-400">
            503 · Maintenance
          </span>
          <h1 className="text-xl font-semibold">Briefly under maintenance</h1>
          <p className="text-sm text-zinc-400">
            {data.subdomainName}.{rootDomain} is paused for an update.
          </p>
        </div>
      </main>
    );
  }

  if (data.status === "suspended") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-6 text-zinc-100">
        <div className="max-w-md space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
          <span className="inline-block rounded-full border border-red-500/40 px-3 py-1 font-mono text-[11px] text-red-400">
            403 · Suspended
          </span>
          <h1 className="text-xl font-semibold">Portfolio suspended</h1>
          <p className="text-sm text-zinc-400">
            This subdomain has been suspended by an administrator.
          </p>
        </div>
      </main>
    );
  }

  return (
    <PortfolioRenderer
      content={data.portfolio.content}
      graph={data.portfolio.graph}
      template={data.portfolio.template}
      subdomainLabel={`${data.subdomainName}.${rootDomain}`}
    />
  );
}
