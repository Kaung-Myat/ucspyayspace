import { getDb } from "./db";

export type PortfolioTemplate = "minimal-dark" | "bento" | "terminal";
export type PortfolioThemeMode = "dark" | "light";
export type PortfolioFont = "sans" | "mono" | "serif";

export type SectionNodeType =
  | "profile"
  | "skills"
  | "projects"
  | "experience"
  | "education"
  | "contact";

export interface BuilderNode {
  id: string;
  type: SectionNodeType;
  label: string;
  x: number;
  y: number;
  enabled: boolean;
}

export interface BuilderEdge {
  id: string;
  from: string;
  to: string;
}

// --- FlutterFlow-style Canvas Block Types ---
export type BlockType =
  | "hero"
  | "heading"
  | "text"
  | "image"
  | "button"
  | "divider"
  | "spacer"
  | "stats"
  | "skills"
  | "projects"
  | "experience"
  | "education"
  | "certifications"
  | "socials"
  | "video"
  | "faq"
  | "contact"
  | "contact-form"
  | "badge";

export type BlockAccent = "cyan" | "emerald" | "violet" | "amber" | "rose" | "zinc";
export type BlockSurface = "transparent" | "card" | "bordered";
export type BlockPadding = "sm" | "md" | "lg";
export type BlockAlign = "left" | "center" | "right";
export type BlockColumns = 1 | 2 | 3;

export interface BlockStyle {
  align: BlockAlign;
  padding: BlockPadding;
  surface: BlockSurface;
  accent: BlockAccent;
  columns: BlockColumns;
  rounded: "none" | "md" | "xl" | "2xl";
}

export interface SocialLinkItem {
  platform: "github" | "linkedin" | "facebook" | "telegram" | "youtube" | "x" | "website" | "email";
  label: string;
  url: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface BlockProps {
  title?: string;
  subtitle?: string;
  body?: string;
  imageUrl?: string;
  imageCaption?: string;
  buttonLabel?: string;
  buttonUrl?: string;
  badgeText?: string;
  stats?: { label: string; value: string }[];
  spacerHeight?: number; // px
  socials?: SocialLinkItem[];
  videoUrl?: string;
  videoCaption?: string;
  faqs?: FaqItem[];
  formTitle?: string;
  formSubtitle?: string;
}

export interface CanvasBlock {
  id: string;
  type: BlockType;
  label: string;
  style: BlockStyle;
  props?: BlockProps;
}

export interface BuilderGraph {
  nodes: BuilderNode[];
  edges: BuilderEdge[];
  /** FlutterFlow-style ordered visual blocks dropped onto the canvas. */
  blocks?: CanvasBlock[];
  /** Portfolio page theme mode independent of the console theme. */
  themeMode?: PortfolioThemeMode;
  /** Font pairing for the portfolio page. */
  fontFamily?: PortfolioFont;
  /** Show sticky anchor navigation bar at the top of the portfolio. */
  showNavbar?: boolean;
  /** Show one-click Save as PDF / Print button on the live page. */
  showPrintButton?: boolean;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  tech: string[];
  liveUrl: string;
  repoUrl: string;
  imageUrl: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  description: string;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  period: string;
  details: string;
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  credentialUrl: string;
}

export interface PortfolioSeo {
  title: string;
  description: string;
  ogImageUrl: string;
}

export interface PortfolioContent {
  profile: {
    displayName: string;
    headline: string;
    bio: string;
    location: string;
    avatarUrl: string;
    resumeUrl: string;
    availableForWork: boolean;
  };
  skills: {
    groups: { name: string; items: string[] }[];
  };
  projects: ProjectItem[];
  experience: ExperienceItem[];
  education: EducationItem[];
  certifications?: CertificationItem[];
  contact: {
    email: string;
    github: string;
    linkedin: string;
    website: string;
  };
  seo?: PortfolioSeo;
}

export interface PortfolioRecord {
  id: string;
  userId: string;
  subdomainId: string | null;
  template: PortfolioTemplate;
  graph: BuilderGraph;
  content: PortfolioContent;
  isPublished: boolean;
  updatedAt: number;
  createdAt: number;
}

interface RawPortfolioRow {
  id: string;
  user_id: string;
  subdomain_id: string | null;
  template: string | null;
  nodes_json: string;
  content_json: string;
  is_published: number | null;
  updated_at: number | null;
  created_at: number | null;
}

export const DEFAULT_BLOCK_STYLE: BlockStyle = {
  align: "left",
  padding: "md",
  surface: "transparent",
  accent: "cyan",
  columns: 2,
  rounded: "xl",
};

export function createBlock(
  type: BlockType,
  overrides?: {
    label?: string;
    style?: Partial<BlockStyle>;
    props?: Partial<BlockProps>;
  },
): CanvasBlock {
  const id = `blk-${crypto.randomUUID().slice(0, 8)}`;
  const baseStyle: BlockStyle = { ...DEFAULT_BLOCK_STYLE, ...(overrides?.style ?? {}) };

  switch (type) {
    case "hero":
      return {
        id,
        type,
        label: overrides?.label ?? "Hero / Profile",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "bordered" },
      };
    case "heading":
      return {
        id,
        type,
        label: overrides?.label ?? "Heading",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm" },
        props: {
          title: "Featured Work",
          subtitle: "A curated collection of what I've shipped recently.",
          ...(overrides?.props ?? {}),
        },
      };
    case "text":
      return {
        id,
        type,
        label: overrides?.label ?? "Paragraph",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm" },
        props: {
          body: "Write a short intro, story, or philosophy about your work as a developer.",
          ...(overrides?.props ?? {}),
        },
      };
    case "badge":
      return {
        id,
        type,
        label: overrides?.label ?? "Status Pill",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm", accent: "emerald" },
        props: {
          badgeText: "Available for Internships · 2027",
          ...(overrides?.props ?? {}),
        },
      };
    case "image":
      return {
        id,
        type,
        label: overrides?.label ?? "Image (R2)",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm" },
        props: {
          imageUrl: "",
          imageCaption: "",
          ...(overrides?.props ?? {}),
        },
      };
    case "button":
      return {
        id,
        type,
        label: overrides?.label ?? "Action Button",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm" },
        props: {
          buttonLabel: "Let's Work Together",
          buttonUrl: "",
          ...(overrides?.props ?? {}),
        },
      };
    case "divider":
      return {
        id,
        type,
        label: overrides?.label ?? "Divider",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm" },
      };
    case "spacer":
      return {
        id,
        type,
        label: overrides?.label ?? "Spacer",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm" },
        props: { spacerHeight: 32, ...(overrides?.props ?? {}) },
      };
    case "stats":
      return {
        id,
        type,
        label: overrides?.label ?? "Stats Row",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "card", columns: 3 },
        props: {
          stats: [
            { label: "Projects Built", value: "12+" },
            { label: "Tech Stacks", value: "8" },
            { label: "Contributions", value: "400+" },
          ],
          ...(overrides?.props ?? {}),
        },
      };
    case "skills":
      return {
        id,
        type,
        label: overrides?.label ?? "Skills Grid",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "card", columns: 3 },
      };
    case "projects":
      return {
        id,
        type,
        label: overrides?.label ?? "Projects Grid",
        style: { ...baseStyle, columns: overrides?.style?.columns ?? 2 },
      };
    case "experience":
      return {
        id,
        type,
        label: overrides?.label ?? "Experience",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "card", columns: 1 },
      };
    case "education":
      return {
        id,
        type,
        label: overrides?.label ?? "Education",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "card", columns: 1 },
      };
    case "certifications":
      return {
        id,
        type,
        label: overrides?.label ?? "Certifications",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "card", columns: 2 },
      };
    case "socials":
      return {
        id,
        type,
        label: overrides?.label ?? "Social Links",
        style: { ...baseStyle, padding: overrides?.style?.padding ?? "sm", align: "center" },
        props: {
          socials: [
            { platform: "github", label: "GitHub", url: "" },
            { platform: "linkedin", label: "LinkedIn", url: "" },
            { platform: "telegram", label: "Telegram", url: "" },
          ],
          ...(overrides?.props ?? {}),
        },
      };
    case "video":
      return {
        id,
        type,
        label: overrides?.label ?? "Video Demo",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "card" },
        props: {
          title: "Project Walkthrough",
          videoUrl: "",
          videoCaption: "Paste a YouTube link to embed a live demo.",
          ...(overrides?.props ?? {}),
        },
      };
    case "faq":
      return {
        id,
        type,
        label: overrides?.label ?? "FAQ / Services",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "card" },
        props: {
          title: "Frequently Asked",
          faqs: [
            {
              question: "Are you available for internships or freelance work?",
              answer: "Yes! I'm open to remote internships and part-time web/mobile projects.",
            },
            {
              question: "What tech stack do you prefer?",
              answer: "Next.js, TypeScript, Flutter, and Cloudflare Workers for fast edge apps.",
            },
          ],
          ...(overrides?.props ?? {}),
        },
      };
    case "contact":
      return {
        id,
        type,
        label: overrides?.label ?? "Contact Links",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "bordered" },
      };
    case "contact-form":
      return {
        id,
        type,
        label: overrides?.label ?? "Message Form",
        style: { ...baseStyle, surface: overrides?.style?.surface ?? "bordered" },
        props: {
          formTitle: "Send a Message",
          formSubtitle: "Have a project, internship, or idea? Reach out directly.",
          ...(overrides?.props ?? {}),
        },
      };
  }
}

export interface StarterPreset {
  id: string;
  name: string;
  desc: string;
  template: PortfolioTemplate;
  fontFamily: PortfolioFont;
  accent: BlockAccent;
  buildBlocks: () => CanvasBlock[];
}

export const STARTER_PRESETS: StarterPreset[] = [
  {
    id: "swe",
    name: "Software Engineer",
    desc: "Hero, Stats, Skills, Projects, Experience, Education & Form",
    template: "minimal-dark",
    fontFamily: "sans",
    accent: "cyan",
    buildBlocks: () => [
      createBlock("hero", { style: { surface: "bordered", padding: "lg", accent: "cyan" } }),
      createBlock("socials", { style: { padding: "sm", align: "left", accent: "cyan" } }),
      createBlock("stats", { style: { surface: "card", padding: "md", columns: 3, accent: "cyan" } }),
      createBlock("skills", { style: { surface: "card", padding: "md", columns: 3, accent: "cyan" } }),
      createBlock("projects", { style: { surface: "transparent", padding: "sm", columns: 2, accent: "cyan" } }),
      createBlock("experience", { style: { surface: "card", padding: "md", columns: 1, accent: "cyan" } }),
      createBlock("education", { style: { surface: "card", padding: "md", columns: 1, accent: "cyan" } }),
      createBlock("contact-form", { style: { surface: "bordered", padding: "md", accent: "cyan" } }),
    ],
  },
  {
    id: "mobile",
    name: "Mobile Developer",
    desc: "App demo video, Flutter/Android skills & project cards",
    template: "bento",
    fontFamily: "sans",
    accent: "emerald",
    buildBlocks: () => [
      createBlock("badge", { style: { align: "center", accent: "emerald" }, props: { badgeText: "Flutter & Android Developer" } }),
      createBlock("hero", { style: { surface: "bordered", padding: "lg", align: "center", accent: "emerald" } }),
      createBlock("video", { style: { surface: "card", padding: "md", accent: "emerald" }, props: { title: "App Demo Reel" } }),
      createBlock("projects", { style: { surface: "transparent", padding: "sm", columns: 2, accent: "emerald" } }),
      createBlock("skills", { style: { surface: "card", padding: "md", columns: 3, accent: "emerald" } }),
      createBlock("faq", { style: { surface: "card", padding: "md", accent: "emerald" } }),
      createBlock("contact", { style: { surface: "bordered", padding: "md", accent: "emerald" } }),
    ],
  },
  {
    id: "designer",
    name: "UI/UX Designer",
    desc: "Editorial serif layout with large visuals & FAQ",
    template: "minimal-dark",
    fontFamily: "serif",
    accent: "violet",
    buildBlocks: () => [
      createBlock("hero", { style: { surface: "transparent", padding: "lg", align: "center", accent: "violet" } }),
      createBlock("divider", { style: { accent: "violet" } }),
      createBlock("heading", { style: { align: "center", accent: "violet" }, props: { title: "Selected Case Studies", subtitle: "Interfaces designed for clarity and craft." } }),
      createBlock("projects", { style: { surface: "transparent", padding: "sm", columns: 2, accent: "violet" } }),
      createBlock("experience", { style: { surface: "card", padding: "md", columns: 1, accent: "violet" } }),
      createBlock("faq", { style: { surface: "card", padding: "md", accent: "violet" } }),
      createBlock("contact-form", { style: { surface: "bordered", padding: "md", accent: "violet" } }),
    ],
  },
  {
    id: "research",
    name: "Research / Academic",
    desc: "Terminal mono style with education, certifications & CV",
    template: "terminal",
    fontFamily: "mono",
    accent: "amber",
    buildBlocks: () => [
      createBlock("hero", { style: { surface: "bordered", padding: "lg", accent: "amber" } }),
      createBlock("text", { style: { accent: "amber" }, props: { body: "Research interests: Distributed systems, machine learning, and accessible computing for Myanmar." } }),
      createBlock("education", { style: { surface: "card", padding: "md", columns: 1, accent: "amber" } }),
      createBlock("certifications", { style: { surface: "card", padding: "md", columns: 2, accent: "amber" } }),
      createBlock("projects", { style: { surface: "card", padding: "md", columns: 1, accent: "amber" } }),
      createBlock("contact", { style: { surface: "bordered", padding: "md", accent: "amber" } }),
    ],
  },
];

export const DEFAULT_BLOCKS: CanvasBlock[] = [
  createBlock("hero", { style: { surface: "bordered", padding: "lg", accent: "cyan" } }),
  createBlock("stats", { style: { surface: "card", padding: "md", columns: 3 } }),
  createBlock("skills", { style: { surface: "card", padding: "md", columns: 3 } }),
  createBlock("projects", { style: { surface: "transparent", padding: "sm", columns: 2 } }),
  createBlock("experience", { style: { surface: "card", padding: "md", columns: 1 } }),
  createBlock("education", { style: { surface: "card", padding: "md", columns: 1 } }),
  createBlock("contact", { style: { surface: "bordered", padding: "md", accent: "cyan" } }),
];

export const DEFAULT_GRAPH: BuilderGraph = {
  nodes: [
    { id: "node-profile", type: "profile", label: "Profile", x: 60, y: 180, enabled: true },
    { id: "node-skills", type: "skills", label: "Skills", x: 310, y: 60, enabled: true },
    { id: "node-projects", type: "projects", label: "Projects", x: 310, y: 180, enabled: true },
    { id: "node-experience", type: "experience", label: "Experience", x: 310, y: 300, enabled: true },
    { id: "node-education", type: "education", label: "Education", x: 560, y: 120, enabled: true },
    { id: "node-contact", type: "contact", label: "Contact", x: 560, y: 260, enabled: true },
  ],
  edges: [
    { id: "edge-1", from: "node-profile", to: "node-skills" },
    { id: "edge-2", from: "node-profile", to: "node-projects" },
    { id: "edge-3", from: "node-profile", to: "node-experience" },
    { id: "edge-4", from: "node-projects", to: "node-education" },
    { id: "edge-5", from: "node-experience", to: "node-contact" },
  ],
  blocks: DEFAULT_BLOCKS,
  themeMode: "dark",
  fontFamily: "sans",
  showNavbar: true,
  showPrintButton: true,
};

export function ensureCanvasBlocks(graph: BuilderGraph): CanvasBlock[] {
  if (Array.isArray(graph.blocks) && graph.blocks.length > 0) {
    return graph.blocks;
  }
  const sectionOrder = resolveSectionOrder(graph);
  const converted: CanvasBlock[] = sectionOrder.map((sec) => {
    switch (sec) {
      case "profile":
        return createBlock("hero");
      case "skills":
        return createBlock("skills");
      case "projects":
        return createBlock("projects");
      case "experience":
        return createBlock("experience");
      case "education":
        return createBlock("education");
      case "contact":
        return createBlock("contact");
    }
  });
  return converted.length > 0 ? converted : DEFAULT_BLOCKS;
}

export function createDefaultContent(seed?: {
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
}): PortfolioContent {
  return {
    profile: {
      displayName: seed?.name?.trim() || "UCSPyay Student Developer",
      headline: "Software Engineering Student · Building for the Web & Mobile",
      bio: "Computer Science student at University of Computer Studies, Pyay. I love turning ideas into fast, clean apps.",
      location: "Pyay, Myanmar",
      avatarUrl: seed?.avatarUrl ?? "",
      resumeUrl: "",
      availableForWork: true,
    },
    skills: {
      groups: [
        { name: "Languages", items: ["TypeScript", "Dart", "Python", "SQL"] },
        { name: "Frameworks", items: ["Next.js", "Flutter", "React", "Tailwind CSS"] },
        { name: "Tools", items: ["Git", "Cloudflare Workers", "Docker", "Figma"] },
      ],
    },
    projects: [
      {
        id: "proj-1",
        title: "UCSPyaySpace Portfolio",
        description: "Personal developer site hosted on UCSPyaySpace with instant edge delivery.",
        tech: ["Next.js", "Tailwind CSS", "Cloudflare"],
        liveUrl: "",
        repoUrl: "",
        imageUrl: "",
      },
    ],
    experience: [
      {
        id: "exp-1",
        role: "Student Developer",
        company: "UCSPyay Coding Club",
        period: "2025 — Present",
        description: "Collaborated on campus tools and open-source student projects.",
      },
    ],
    education: [
      {
        id: "edu-1",
        school: "University of Computer Studies, Pyay",
        degree: "B.C.Sc. / B.C.Tech.",
        period: "2022 — Present",
        details: "Focused on software engineering, web systems, and mobile development.",
      },
    ],
    certifications: [
      {
        id: "cert-1",
        title: "Web Development Fundamentals",
        issuer: "UCSPyay Coding Club",
        date: "2025",
        credentialUrl: "",
      },
    ],
    contact: {
      email: seed?.email ?? "",
      github: "",
      linkedin: "",
      website: "",
    },
    seo: {
      title: "",
      description: "",
      ogImageUrl: "",
    },
  };
}

/**
 * Derive ordered section types from the legacy node graph using BFS from the
 * profile root, falling back to any enabled nodes not yet connected.
 */
export function resolveSectionOrder(graph: BuilderGraph): SectionNodeType[] {
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const adjacency = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (!nodeMap.has(edge.from) || !nodeMap.has(edge.to)) continue;
    const list = adjacency.get(edge.from) ?? [];
    list.push(edge.to);
    adjacency.set(edge.from, list);
  }

  const visited = new Set<string>();
  const ordered: SectionNodeType[] = [];

  const root = graph.nodes.find((n) => n.type === "profile") ?? graph.nodes[0];
  if (root) {
    const queue = [root.id];
    visited.add(root.id);
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      const node = nodeMap.get(currentId);
      if (node && node.enabled) {
        ordered.push(node.type);
      }
      const nextIds = (adjacency.get(currentId) ?? []).sort((a, b) => {
        const na = nodeMap.get(a);
        const nb = nodeMap.get(b);
        return (na?.y ?? 0) - (nb?.y ?? 0);
      });
      for (const nxt of nextIds) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
  }

  const leftovers = graph.nodes
    .filter((n) => n.enabled && !visited.has(n.id))
    .sort((a, b) => a.y - b.y);
  for (const node of leftovers) {
    if (!ordered.includes(node.type)) {
      ordered.push(node.type);
    }
  }

  return Array.from(new Set(ordered));
}

function normalizeTemplate(raw: string | null | undefined): PortfolioTemplate {
  if (raw === "bento" || raw === "terminal") return raw;
  return "minimal-dark";
}

function mapPortfolioRow(row: RawPortfolioRow): PortfolioRecord {
  let graph: BuilderGraph = DEFAULT_GRAPH;
  let content: PortfolioContent = createDefaultContent();
  try {
    const parsedGraph = JSON.parse(row.nodes_json) as Partial<BuilderGraph>;
    if (Array.isArray(parsedGraph.nodes) && Array.isArray(parsedGraph.edges)) {
      graph = {
        nodes: parsedGraph.nodes,
        edges: parsedGraph.edges,
        blocks: Array.isArray(parsedGraph.blocks) ? parsedGraph.blocks : undefined,
        themeMode: parsedGraph.themeMode === "light" ? "light" : "dark",
        fontFamily:
          parsedGraph.fontFamily === "mono" || parsedGraph.fontFamily === "serif"
            ? parsedGraph.fontFamily
            : "sans",
        showNavbar: parsedGraph.showNavbar ?? true,
        showPrintButton: parsedGraph.showPrintButton ?? true,
      };
    }
  } catch {
    graph = DEFAULT_GRAPH;
  }

  try {
    const parsedContent = JSON.parse(row.content_json) as Partial<PortfolioContent>;
    if (parsedContent && parsedContent.profile) {
      const defaults = createDefaultContent();
      content = {
        ...defaults,
        ...parsedContent,
        profile: { ...defaults.profile, ...parsedContent.profile },
        skills: parsedContent.skills ?? { groups: [] },
        projects: Array.isArray(parsedContent.projects) ? parsedContent.projects : [],
        experience: Array.isArray(parsedContent.experience) ? parsedContent.experience : [],
        education: Array.isArray(parsedContent.education) ? parsedContent.education : [],
        certifications: Array.isArray(parsedContent.certifications)
          ? parsedContent.certifications
          : defaults.certifications,
        contact: { ...defaults.contact, ...(parsedContent.contact ?? {}) },
        seo: { ...defaults.seo!, ...(parsedContent.seo ?? {}) },
      };
    }
  } catch {
    content = createDefaultContent();
  }

  return {
    id: row.id,
    userId: row.user_id,
    subdomainId: row.subdomain_id,
    template: normalizeTemplate(row.template),
    graph,
    content,
    isPublished: Boolean(row.is_published),
    updatedAt: Number(row.updated_at ?? 0),
    createdAt: Number(row.created_at ?? 0),
  };
}

export async function getPortfolioByUserId(
  userId: string,
): Promise<PortfolioRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT id, user_id, subdomain_id, template, nodes_json, content_json,
              is_published, updated_at, created_at
       FROM portfolios
       WHERE user_id = ?
       ORDER BY updated_at DESC
       LIMIT 1`,
    )
    .bind(userId)
    .first<RawPortfolioRow>();
  return row ? mapPortfolioRow(row) : null;
}

export async function getPublishedPortfolioBySubdomain(subdomain: string): Promise<{
  portfolio: PortfolioRecord;
  subdomainName: string;
  status: "active" | "maintenance" | "suspended";
} | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT p.id, p.user_id, p.subdomain_id, p.template, p.nodes_json, p.content_json,
              p.is_published, p.updated_at, p.created_at,
              s.subdomain AS subdomain_name, s.status AS sub_status
       FROM subdomains s
       JOIN portfolios p ON p.subdomain_id = s.id
       WHERE s.subdomain = ?
         AND s.mode = 'builder'
         AND p.is_published = 1
       LIMIT 1`,
    )
    .bind(subdomain.toLowerCase())
    .first<
      RawPortfolioRow & {
        subdomain_name: string;
        sub_status: string | null;
      }
    >();

  if (!row) return null;
  const status =
    row.sub_status === "maintenance" || row.sub_status === "suspended"
      ? row.sub_status
      : "active";

  return {
    portfolio: mapPortfolioRow(row),
    subdomainName: row.subdomain_name,
    status,
  };
}
