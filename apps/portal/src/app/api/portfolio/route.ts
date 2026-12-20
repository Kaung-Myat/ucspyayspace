import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { syncSubdomainCache } from "@/lib/kv";
import {
  createDefaultContent,
  DEFAULT_GRAPH,
  getPortfolioByUserId,
  type BuilderGraph,
  type PortfolioContent,
  type PortfolioTemplate,
} from "@/lib/portfolio";
import { getUserSubdomains } from "@/lib/subdomains";

export const dynamic = "force-dynamic";

const ALLOWED_TEMPLATES = new Set<PortfolioTemplate>([
  "minimal-dark",
  "bento",
  "terminal",
]);

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [existing, subdomains] = await Promise.all([
      getPortfolioByUserId(session.user.id),
      getUserSubdomains(session.user.id),
    ]);

    if (existing) {
      return NextResponse.json({ portfolio: existing, subdomains });
    }

    return NextResponse.json({
      portfolio: {
        id: null,
        userId: session.user.id,
        subdomainId: subdomains[0]?.id ?? null,
        template: "minimal-dark" as PortfolioTemplate,
        graph: DEFAULT_GRAPH,
        content: createDefaultContent({
          name: session.user.name,
          email: session.user.email,
          avatarUrl: session.user.image,
        }),
        isPublished: false,
        updatedAt: Math.floor(Date.now() / 1000),
        createdAt: Math.floor(Date.now() / 1000),
      },
      subdomains,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load portfolio.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      subdomainId?: string | null;
      template?: PortfolioTemplate;
      graph?: BuilderGraph;
      content?: PortfolioContent;
      isPublished?: boolean;
    };

    const template: PortfolioTemplate = ALLOWED_TEMPLATES.has(
      body.template as PortfolioTemplate,
    )
      ? (body.template as PortfolioTemplate)
      : "minimal-dark";

    const graph: BuilderGraph =
      body.graph &&
      Array.isArray(body.graph.nodes) &&
      Array.isArray(body.graph.edges)
        ? body.graph
        : DEFAULT_GRAPH;

    const content: PortfolioContent =
      body.content && body.content.profile
        ? body.content
        : createDefaultContent({
            name: session.user.name,
            email: session.user.email,
            avatarUrl: session.user.image,
          });

    const isPublished = Boolean(body.isPublished);
    const db = await getDb();

    // Verify ownership of chosen subdomain if specified
    let chosenSub: { id: string; subdomain: string; status: string } | null = null;
    if (body.subdomainId) {
      const subRow = await db
        .prepare(
          "SELECT id, subdomain, status FROM subdomains WHERE id = ? AND user_id = ? LIMIT 1",
        )
        .bind(body.subdomainId, session.user.id)
        .first<{ id: string; subdomain: string; status: string }>();

      if (!subRow) {
        return NextResponse.json(
          { error: "Selected subdomain not found for your account." },
          { status: 404 },
        );
      }
      chosenSub = subRow;
    }

    const existing = await getPortfolioByUserId(session.user.id);
    const now = Math.floor(Date.now() / 1000);
    const portfolioId = existing?.id ?? crypto.randomUUID();
    const nodesJson = JSON.stringify(graph);
    const contentJson = JSON.stringify(content);

    if (existing) {
      await db
        .prepare(
          `UPDATE portfolios
           SET subdomain_id = ?, template = ?, nodes_json = ?, content_json = ?,
               is_published = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`,
        )
        .bind(
          chosenSub?.id ?? null,
          template,
          nodesJson,
          contentJson,
          isPublished ? 1 : 0,
          now,
          existing.id,
          session.user.id,
        )
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO portfolios
             (id, user_id, subdomain_id, template, nodes_json, content_json, is_published, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          portfolioId,
          session.user.id,
          chosenSub?.id ?? null,
          template,
          nodesJson,
          contentJson,
          isPublished ? 1 : 0,
          now,
          now,
        )
        .run();
    }

    // If published and linked to a subdomain, switch subdomain to 'builder' mode & sync KV
    if (chosenSub && isPublished) {
      const normalizedStatus =
        chosenSub.status === "maintenance" || chosenSub.status === "suspended"
          ? chosenSub.status
          : "active";

      await db
        .prepare(
          "UPDATE subdomains SET mode = 'builder', title = ?, updated_at = ? WHERE id = ? AND user_id = ?",
        )
        .bind(
          content.profile.displayName.slice(0, 80) || chosenSub.subdomain,
          now,
          chosenSub.id,
          session.user.id,
        )
        .run();

      await syncSubdomainCache(chosenSub.subdomain, {
        target_url: `https://builder.internal/${chosenSub.subdomain}`,
        status: normalizedStatus,
        mode: "builder",
      });
    }

    return NextResponse.json({
      saved: true,
      id: portfolioId,
      updatedAt: now,
      isPublished,
      subdomain: chosenSub?.subdomain ?? null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save portfolio.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
