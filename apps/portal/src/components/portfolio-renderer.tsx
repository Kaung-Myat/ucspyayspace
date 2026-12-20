"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Award,
  Check,
  ChevronDown,
  Download,
  Github,
  Globe,
  ImageIcon,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  Menu,
  Printer,
  Send,
  Share2,
  Video,
  X,
} from "lucide-react";
import {
  ensureCanvasBlocks,
  type BlockAccent,
  type BlockType,
  type BuilderGraph,
  type CanvasBlock,
  type PortfolioContent,
  type PortfolioFont,
  type PortfolioTemplate,
  type PortfolioThemeMode,
  type SocialLinkItem,
} from "@/lib/portfolio";

interface PortfolioRendererProps {
  content: PortfolioContent;
  graph: BuilderGraph;
  template: PortfolioTemplate;
  themeMode?: PortfolioThemeMode;
  fontFamily?: PortfolioFont;
  showNavbar?: boolean;
  showPrintButton?: boolean;
  subdomainLabel?: string;
  compact?: boolean;
}

interface ThemePalette {
  pageBg: string;
  pageText: string;
  navBg: string;
  cardBg: string;
  borderedBg: string;
  innerCardBg: string;
  projectBg: string;
  avatarBg: string;
  inputBg: string;
  btnOutlineBg: string;
  btnOutlineBorder: string;
  btnOutlineText: string;
  headingText: string;
  bodyText: string;
  mutedText: string;
  subtleText: string;
  footerText: string;
  dividerTop: string;
  sourceHover: string;
  accentText: Record<BlockAccent, string>;
  accentBadge: Record<BlockAccent, string>;
  accentButton: Record<BlockAccent, string>;
  accentBorder: Record<BlockAccent, string>;
  accentBorderSoft: Record<BlockAccent, string>;
  accentLeftBorder: Record<BlockAccent, string>;
  accentHover: Record<BlockAccent, string>;
  accentLine: Record<BlockAccent, string>;
  accentDot: Record<BlockAccent, string>;
  accentChip: Record<BlockAccent, string>;
}

const DARK_PALETTE: ThemePalette = {
  pageBg: "bg-[#09090b]",
  pageText: "text-zinc-100",
  navBg: "bg-[#09090b]/85 border-zinc-800/80",
  cardBg: "bg-zinc-900/60",
  borderedBg: "bg-zinc-950/60",
  innerCardBg: "bg-zinc-950/50",
  projectBg: "bg-zinc-900/40",
  avatarBg: "bg-zinc-900",
  inputBg: "bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600",
  btnOutlineBg: "bg-zinc-900",
  btnOutlineBorder: "border-zinc-700",
  btnOutlineText: "text-zinc-100",
  headingText: "text-zinc-100",
  bodyText: "text-zinc-300",
  mutedText: "text-zinc-400",
  subtleText: "text-zinc-500",
  footerText: "text-zinc-600",
  dividerTop: "border-zinc-800/80",
  sourceHover: "hover:text-zinc-200",
  accentText: {
    cyan: "text-cyan-400",
    emerald: "text-emerald-400",
    violet: "text-violet-400",
    amber: "text-amber-400",
    rose: "text-rose-400",
    zinc: "text-zinc-300",
  },
  accentBadge: {
    cyan: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    violet: "border-violet-500/30 bg-violet-500/10 text-violet-300",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    rose: "border-rose-500/30 bg-rose-500/10 text-rose-300",
    zinc: "border-zinc-700 bg-zinc-800/70 text-zinc-200",
  },
  accentButton: {
    cyan: "bg-cyan-500 text-zinc-950 hover:bg-cyan-400",
    emerald: "bg-emerald-500 text-zinc-950 hover:bg-emerald-400",
    violet: "bg-violet-500 text-white hover:bg-violet-400",
    amber: "bg-amber-400 text-zinc-950 hover:bg-amber-300",
    rose: "bg-rose-500 text-white hover:bg-rose-400",
    zinc: "bg-zinc-100 text-zinc-950 hover:bg-white",
  },
  accentBorder: {
    cyan: "border-cyan-500/40",
    emerald: "border-emerald-500/40",
    violet: "border-violet-500/40",
    amber: "border-amber-500/40",
    rose: "border-rose-500/40",
    zinc: "border-zinc-700",
  },
  accentBorderSoft: {
    cyan: "border-cyan-500/20",
    emerald: "border-emerald-500/20",
    violet: "border-violet-500/20",
    amber: "border-amber-500/20",
    rose: "border-rose-500/20",
    zinc: "border-zinc-800/80",
  },
  accentLeftBorder: {
    cyan: "border-l-cyan-400",
    emerald: "border-l-emerald-400",
    violet: "border-l-violet-400",
    amber: "border-l-amber-400",
    rose: "border-l-rose-400",
    zinc: "border-l-zinc-600",
  },
  accentHover: {
    cyan: "hover:border-cyan-500/50 hover:text-cyan-300",
    emerald: "hover:border-emerald-500/50 hover:text-emerald-300",
    violet: "hover:border-violet-500/50 hover:text-violet-300",
    amber: "hover:border-amber-500/50 hover:text-amber-300",
    rose: "hover:border-rose-500/50 hover:text-rose-300",
    zinc: "hover:border-zinc-600 hover:text-zinc-100",
  },
  accentLine: {
    cyan: "bg-cyan-500/50",
    emerald: "bg-emerald-500/50",
    violet: "bg-violet-500/50",
    amber: "bg-amber-500/50",
    rose: "bg-rose-500/50",
    zinc: "bg-zinc-800",
  },
  accentDot: {
    cyan: "bg-cyan-400",
    emerald: "bg-emerald-400",
    violet: "bg-violet-400",
    amber: "bg-amber-400",
    rose: "bg-rose-400",
    zinc: "bg-zinc-400",
  },
  accentChip: {
    cyan: "border-cyan-500/25 bg-cyan-500/5 text-cyan-200",
    emerald: "border-emerald-500/25 bg-emerald-500/5 text-emerald-200",
    violet: "border-violet-500/25 bg-violet-500/5 text-violet-200",
    amber: "border-amber-500/25 bg-amber-500/5 text-amber-200",
    rose: "border-rose-500/25 bg-rose-500/5 text-rose-200",
    zinc: "border-zinc-800 bg-zinc-900 text-zinc-300",
  },
};

const LIGHT_PALETTE: ThemePalette = {
  pageBg: "bg-white",
  pageText: "text-zinc-900",
  navBg: "bg-white/90 border-zinc-200",
  cardBg: "bg-zinc-50",
  borderedBg: "bg-white",
  innerCardBg: "bg-white",
  projectBg: "bg-white",
  avatarBg: "bg-zinc-100",
  inputBg: "bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400",
  btnOutlineBg: "bg-white",
  btnOutlineBorder: "border-zinc-300",
  btnOutlineText: "text-zinc-800",
  headingText: "text-zinc-900",
  bodyText: "text-zinc-700",
  mutedText: "text-zinc-600",
  subtleText: "text-zinc-500",
  footerText: "text-zinc-400",
  dividerTop: "border-zinc-200",
  sourceHover: "hover:text-zinc-900",
  accentText: {
    cyan: "text-cyan-700",
    emerald: "text-emerald-700",
    violet: "text-violet-700",
    amber: "text-amber-700",
    rose: "text-rose-700",
    zinc: "text-zinc-700",
  },
  accentBadge: {
    cyan: "border-cyan-200 bg-cyan-50 text-cyan-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    violet: "border-violet-200 bg-violet-50 text-violet-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    rose: "border-rose-200 bg-rose-50 text-rose-700",
    zinc: "border-zinc-300 bg-zinc-100 text-zinc-700",
  },
  accentButton: {
    cyan: "bg-cyan-600 text-white hover:bg-cyan-500",
    emerald: "bg-emerald-600 text-white hover:bg-emerald-500",
    violet: "bg-violet-600 text-white hover:bg-violet-500",
    amber: "bg-amber-500 text-zinc-950 hover:bg-amber-400",
    rose: "bg-rose-600 text-white hover:bg-rose-500",
    zinc: "bg-zinc-900 text-white hover:bg-zinc-800",
  },
  accentBorder: {
    cyan: "border-cyan-300",
    emerald: "border-emerald-300",
    violet: "border-violet-300",
    amber: "border-amber-300",
    rose: "border-rose-300",
    zinc: "border-zinc-300",
  },
  accentBorderSoft: {
    cyan: "border-cyan-200/80",
    emerald: "border-emerald-200/80",
    violet: "border-violet-200/80",
    amber: "border-amber-200/80",
    rose: "border-rose-200/80",
    zinc: "border-zinc-200",
  },
  accentLeftBorder: {
    cyan: "border-l-cyan-500",
    emerald: "border-l-emerald-500",
    violet: "border-l-violet-500",
    amber: "border-l-amber-500",
    rose: "border-l-rose-500",
    zinc: "border-l-zinc-400",
  },
  accentHover: {
    cyan: "hover:border-cyan-400 hover:text-cyan-700",
    emerald: "hover:border-emerald-400 hover:text-emerald-700",
    violet: "hover:border-violet-400 hover:text-violet-700",
    amber: "hover:border-amber-400 hover:text-amber-700",
    rose: "hover:border-rose-400 hover:text-rose-700",
    zinc: "hover:border-zinc-400 hover:text-zinc-900",
  },
  accentLine: {
    cyan: "bg-cyan-400/70",
    emerald: "bg-emerald-400/70",
    violet: "bg-violet-400/70",
    amber: "bg-amber-400/70",
    rose: "bg-rose-400/70",
    zinc: "bg-zinc-200",
  },
  accentDot: {
    cyan: "bg-cyan-500",
    emerald: "bg-emerald-500",
    violet: "bg-violet-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    zinc: "bg-zinc-500",
  },
  accentChip: {
    cyan: "border-cyan-200 bg-cyan-50 text-cyan-800",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-800",
    violet: "border-violet-200 bg-violet-50 text-violet-800",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    rose: "border-rose-200 bg-rose-50 text-rose-800",
    zinc: "border-zinc-200 bg-zinc-100 text-zinc-700",
  },
};

const RADIUS_CLASS = {
  none: "rounded-none",
  md: "rounded-md",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
} as const;

const PADDING_CLASS = {
  sm: "p-3 sm:p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
} as const;

const ALIGN_CLASS = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

const FLEX_JUSTIFY = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
} as const;

const GRID_COLS = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
} as const;

const FONT_CLASS: Record<PortfolioFont, string> = {
  sans: "font-sans",
  mono: "font-mono",
  serif: "font-serif",
};

const NAV_LABELS: Partial<Record<BlockType, string>> = {
  skills: "Skills",
  projects: "Projects",
  experience: "Experience",
  education: "Education",
  certifications: "Certs",
  video: "Demo",
  faq: "FAQ",
  contact: "Contact",
  "contact-form": "Message",
};

function getYoutubeEmbedUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/embed/")) return raw.trim();
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}`;
    }
    return null;
  } catch {
    return null;
  }
}

function getSocialIcon(platform: SocialLinkItem["platform"]) {
  switch (platform) {
    case "github":
      return Github;
    case "linkedin":
      return Linkedin;
    case "email":
      return Mail;
    case "website":
      return Globe;
    default:
      return Share2;
  }
}

export function PortfolioBlockView({
  block,
  content,
  template,
  themeMode = "dark",
  subdomainLabel,
  compact = false,
}: {
  block: CanvasBlock;
  content: PortfolioContent;
  template: PortfolioTemplate;
  themeMode?: PortfolioThemeMode;
  subdomainLabel?: string;
  compact?: boolean;
}) {
  const {
    profile,
    skills,
    projects,
    experience,
    education,
    certifications = [],
    contact,
  } = content;
  const isTerminal = template === "terminal";
  const pal = themeMode === "light" ? LIGHT_PALETTE : DARK_PALETTE;
  const st = block.style;
  const accentText = pal.accentText[st.accent] ?? pal.accentText.cyan;
  const accentBadge = pal.accentBadge[st.accent] ?? pal.accentBadge.cyan;
  const accentButton = pal.accentButton[st.accent] ?? pal.accentButton.cyan;
  const accentBorder = pal.accentBorder[st.accent] ?? pal.accentBorder.cyan;
  const accentBorderSoft = pal.accentBorderSoft[st.accent] ?? pal.accentBorderSoft.cyan;
  const accentLeftBorder = pal.accentLeftBorder[st.accent] ?? pal.accentLeftBorder.cyan;
  const accentHover = pal.accentHover[st.accent] ?? pal.accentHover.cyan;
  const accentLine = pal.accentLine[st.accent] ?? pal.accentLine.cyan;
  const accentDot = pal.accentDot[st.accent] ?? pal.accentDot.cyan;
  const accentChip = pal.accentChip[st.accent] ?? pal.accentChip.cyan;
  const radius = RADIUS_CLASS[st.rounded] ?? RADIUS_CLASS.xl;
  const pad = PADDING_CLASS[st.padding] ?? PADDING_CLASS.md;
  const align = ALIGN_CLASS[st.align] ?? ALIGN_CLASS.left;
  const justify = FLEX_JUSTIFY[st.align] ?? FLEX_JUSTIFY.left;
  const cols = compact ? "grid-cols-1" : GRID_COLS[st.columns] ?? GRID_COLS[2];

  const surface =
    st.surface === "card"
      ? `${pal.cardBg} border ${accentBorderSoft} ${radius} ${pad}`
      : st.surface === "bordered"
        ? `${pal.borderedBg} border ${accentBorder} ${radius} ${pad}`
        : `${radius} ${st.padding === "sm" ? "py-1" : pad}`;

  switch (block.type) {
    case "hero":
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          {isTerminal && (
            <p className={`mb-3 font-mono text-xs ${accentText}`}>
              $ whoami {subdomainLabel ? `--host ${subdomainLabel}` : ""}
            </p>
          )}
          <div
            className={`flex flex-col gap-5 ${
              st.align === "center"
                ? "items-center"
                : st.align === "right"
                  ? "items-end"
                  : compact
                    ? "items-start"
                    : "sm:flex-row sm:items-center"
            }`}
          >
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                className={`shrink-0 border ${accentBorder} object-cover ${
                  compact ? "h-16 w-16" : "h-20 w-20"
                } ${isTerminal ? "rounded-lg" : "rounded-2xl"}`}
              />
            ) : (
              <div
                className={`flex shrink-0 items-center justify-center border ${accentBorder} ${pal.avatarBg} text-xl font-semibold ${accentText} ${
                  compact ? "h-16 w-16" : "h-20 w-20"
                } ${isTerminal ? "rounded-lg" : "rounded-2xl"}`}
              >
                {(profile.displayName || "U").slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2">
              <div className={`flex flex-wrap items-center gap-2.5 ${justify}`}>
                <h1
                  className={`font-semibold tracking-tight ${pal.headingText} ${
                    compact ? "text-xl" : "text-2xl sm:text-3xl"
                  }`}
                >
                  {profile.displayName || "Student Developer"}
                </h1>
                {profile.availableForWork && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${accentBadge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${accentDot}`} />
                    Open to work
                  </span>
                )}
              </div>
              {profile.headline && (
                <p className={`text-sm ${accentText}`}>{profile.headline}</p>
              )}
              {profile.location && (
                <p className={`inline-flex items-center gap-1.5 text-xs ${pal.subtleText} ${justify}`}>
                  <MapPin className="h-3.5 w-3.5" />
                  {profile.location}
                </p>
              )}
            </div>
          </div>

          {profile.bio && (
            <p
              className={`mt-5 text-sm leading-relaxed ${pal.mutedText} ${
                st.align === "center" ? "mx-auto max-w-2xl" : "max-w-2xl"
              }`}
            >
              {profile.bio}
            </p>
          )}

          {profile.resumeUrl && (
            <div className={`mt-5 flex ${justify}`}>
              <a
                href={profile.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 rounded-lg border ${pal.btnOutlineBorder} ${pal.btnOutlineBg} px-3.5 py-2 text-xs font-medium ${pal.btnOutlineText} transition ${accentHover}`}
              >
                <Download className="h-3.5 w-3.5" />
                Download Resume (PDF)
              </a>
            </div>
          )}
        </section>
      );

    case "heading":
      return (
        <section className={`${surface} ${align}`}>
          <h2
            className={`font-semibold tracking-tight ${
              st.accent === "zinc" ? pal.headingText : accentText
            } ${compact ? "text-lg" : "text-xl sm:text-2xl"}`}
          >
            {block.props?.title || "Section Heading"}
          </h2>
          {block.props?.subtitle && (
            <p className={`mt-1.5 text-xs sm:text-sm ${pal.mutedText}`}>
              {block.props.subtitle}
            </p>
          )}
        </section>
      );

    case "text":
      return (
        <section className={`${surface} ${align}`}>
          <p
            className={`whitespace-pre-line text-sm leading-relaxed ${pal.bodyText} ${
              st.align === "left" ? `border-l-2 pl-3.5 ${accentLeftBorder}` : ""
            }`}
          >
            {block.props?.body || "Add your text in the Properties Inspector."}
          </p>
        </section>
      );

    case "badge":
      return (
        <section className={`${surface} flex ${justify}`}>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] ${accentBadge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${accentDot}`} />
            {block.props?.badgeText || "Status Badge"}
          </span>
        </section>
      );

    case "socials": {
      const items = block.props?.socials ?? [];
      return (
        <section className={`${surface} flex flex-wrap gap-2 ${justify}`}>
          {items.map((item, idx) => {
            const Icon = getSocialIcon(item.platform);
            const href =
              item.platform === "email" && item.url && !item.url.startsWith("mailto:")
                ? `mailto:${item.url}`
                : item.url || "#";
            return (
              <a
                key={`${item.platform}-${idx}`}
                href={href}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 rounded-full border ${accentBorderSoft} ${pal.btnOutlineBg} px-3.5 py-1.5 text-xs font-medium ${pal.btnOutlineText} transition ${accentHover}`}
              >
                <Icon className={`h-3.5 w-3.5 ${accentText}`} />
                {item.label || item.platform}
              </a>
            );
          })}
        </section>
      );
    }

    case "video": {
      const embedUrl = getYoutubeEmbedUrl(block.props?.videoUrl);
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title={block.props?.title || "Video Demo"}
            command="./play_demo.sh"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className="mt-4">
            {embedUrl ? (
              <div className={`overflow-hidden border ${accentBorder} ${radius} aspect-video w-full`}>
                <iframe
                  src={embedUrl}
                  title={block.props?.title || "Demo video"}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : (
              <div
                className={`flex flex-col items-center justify-center gap-2 border border-dashed ${accentBorder} ${pal.innerCardBg} py-10 ${pal.subtleText} ${radius}`}
              >
                <Video className={`h-6 w-6 ${accentText}`} />
                <span className="text-xs">
                  Paste a YouTube URL in the Properties Inspector
                </span>
              </div>
            )}
            {block.props?.videoCaption && (
              <p className={`mt-2 text-xs ${pal.subtleText}`}>
                {block.props.videoCaption}
              </p>
            )}
          </div>
        </section>
      );
    }

    case "faq": {
      const faqs = block.props?.faqs ?? [];
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title={block.props?.title || "FAQ"}
            command="man faq"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className="mt-4 space-y-2.5 text-left">
            {faqs.map((item, idx) => (
              <details
                key={idx}
                className={`group border ${accentBorderSoft} ${pal.innerCardBg} p-3.5 ${radius}`}
              >
                <summary className={`flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium ${pal.headingText}`}>
                  <span>{item.question}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition group-open:rotate-180 ${accentText}`} />
                </summary>
                <p className={`mt-2 text-xs leading-relaxed ${pal.mutedText}`}>
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      );
    }

    case "image":
      return (
        <section className={`${surface} ${align}`}>
          {block.props?.imageUrl ? (
            <figure className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={block.props.imageUrl}
                alt={block.props.imageCaption || "Portfolio image"}
                className={`w-full border ${accentBorder} object-cover ${radius}`}
              />
              {block.props.imageCaption && (
                <figcaption className={`text-xs ${st.accent === "zinc" ? pal.subtleText : accentText}`}>
                  {block.props.imageCaption}
                </figcaption>
              )}
            </figure>
          ) : (
            <div
              className={`flex flex-col items-center justify-center gap-2 border border-dashed ${accentBorder} ${pal.innerCardBg} py-10 ${pal.subtleText} ${radius}`}
            >
              <ImageIcon className={`h-6 w-6 ${accentText}`} />
              <span className="text-xs">Upload an image to R2 from the Inspector</span>
            </div>
          )}
        </section>
      );

    case "button":
      return (
        <section className={`${surface} flex ${justify}`}>
          <a
            href={block.props?.buttonUrl || "#"}
            target={block.props?.buttonUrl?.startsWith("http") ? "_blank" : undefined}
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold transition ${radius} ${accentButton}`}
          >
            {block.props?.buttonLabel || "Click Here"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </section>
      );

    case "divider":
      return (
        <div className="py-2">
          <div className={`h-px w-full ${accentLine}`} />
        </div>
      );

    case "spacer":
      return (
        <div
          style={{ height: Math.max(8, Math.min(160, Number(block.props?.spacerHeight ?? 32))) }}
          aria-hidden="true"
        />
      );

    case "stats":
      return (
        <section className={surface}>
          <div className={`grid gap-3 ${cols}`}>
            {(block.props?.stats ?? []).map((item, idx) => (
              <div
                key={`${item.label}-${idx}`}
                className={`border ${accentBorderSoft} ${pal.innerCardBg} p-4 ${align} ${radius}`}
              >
                <p className={`font-mono text-2xl font-semibold ${accentText}`}>
                  {item.value}
                </p>
                <p className={`mt-1 text-xs ${pal.subtleText}`}>{item.label}</p>
              </div>
            ))}
          </div>
        </section>
      );

    case "skills":
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title="Skills"
            command="cat skills.json"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className={`mt-4 grid gap-3 ${cols}`}>
            {skills.groups.map((group, idx) => (
              <div
                key={`${group.name}-${idx}`}
                className={`border ${accentBorderSoft} ${pal.innerCardBg} p-4 ${radius}`}
              >
                <p className={`text-[11px] font-medium uppercase tracking-wider ${pal.subtleText}`}>
                  {group.name}
                </p>
                <div className={`mt-2.5 flex flex-wrap gap-1.5 ${justify}`}>
                  {group.items.map((item, i) => (
                    <span
                      key={`${item}-${i}`}
                      className={`rounded-md border px-2 py-1 font-mono text-[11px] ${accentChip}`}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      );

    case "projects":
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title="Projects"
            command="ls -la ./projects"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className={`mt-4 grid gap-4 ${cols}`}>
            {projects.map((proj) => (
              <article
                key={proj.id}
                className={`flex flex-col overflow-hidden border ${accentBorderSoft} ${pal.projectBg} text-left transition ${accentHover} ${radius}`}
              >
                {proj.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={proj.imageUrl}
                    alt={proj.title}
                    className={`h-40 w-full border-b ${accentBorderSoft} object-cover`}
                  />
                )}
                <div className="flex flex-1 flex-col p-4">
                  <h3 className={`text-sm font-semibold ${pal.headingText}`}>
                    {proj.title || "Untitled Project"}
                  </h3>
                  {proj.description && (
                    <p className={`mt-1.5 flex-1 text-xs leading-relaxed ${pal.mutedText}`}>
                      {proj.description}
                    </p>
                  )}
                  {proj.tech.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {proj.tech.map((t, i) => (
                        <span
                          key={`${t}-${i}`}
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${accentChip}`}
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {(proj.liveUrl || proj.repoUrl) && (
                    <div className={`mt-4 flex flex-wrap items-center gap-3 border-t ${pal.dividerTop} pt-3 text-xs`}>
                      {proj.liveUrl && (
                        <a
                          href={proj.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 hover:underline ${accentText}`}
                        >
                          Live Demo <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {proj.repoUrl && (
                        <a
                          href={proj.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 ${pal.mutedText} ${pal.sourceHover}`}
                        >
                          <Github className="h-3.5 w-3.5" /> Source
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      );

    case "experience":
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title="Experience"
            command="git log --oneline experience"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className={`mt-4 grid gap-3 ${cols}`}>
            {experience.map((item) => (
              <div
                key={item.id}
                className={`border ${accentBorderSoft} border-l-2 ${accentLeftBorder} ${pal.innerCardBg} p-4 text-left ${radius}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className={`text-sm font-semibold ${pal.headingText}`}>
                    {item.role}
                    {item.company ? (
                      <span className={`font-normal ${accentText}`}> · {item.company}</span>
                    ) : null}
                  </h3>
                  {item.period && (
                    <span className={`font-mono text-[11px] ${pal.subtleText}`}>
                      {item.period}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className={`mt-2 text-xs leading-relaxed ${pal.mutedText}`}>
                    {item.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      );

    case "education":
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title="Education"
            command="cat education.md"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className={`mt-4 grid gap-3 ${cols}`}>
            {education.map((item) => (
              <div
                key={item.id}
                className={`border ${accentBorderSoft} ${pal.innerCardBg} p-4 text-left ${radius}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className={`text-sm font-semibold ${pal.headingText}`}>
                    {item.school}
                  </h3>
                  {item.period && (
                    <span className={`font-mono text-[11px] ${pal.subtleText}`}>
                      {item.period}
                    </span>
                  )}
                </div>
                {item.degree && (
                  <p className={`mt-1 text-xs ${accentText}`}>{item.degree}</p>
                )}
                {item.details && (
                  <p className={`mt-1.5 text-xs leading-relaxed ${pal.mutedText}`}>
                    {item.details}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      );

    case "certifications":
      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title="Certifications"
            command="ls ./certs"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className={`mt-4 grid gap-3 ${cols}`}>
            {certifications.map((cert) => (
              <div
                key={cert.id}
                className={`flex items-start gap-3 border ${accentBorderSoft} ${pal.innerCardBg} p-4 text-left ${radius}`}
              >
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${accentBadge}`}>
                  <Award className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className={`truncate text-sm font-semibold ${pal.headingText}`}>
                    {cert.title}
                  </h3>
                  <p className={`text-xs ${pal.mutedText}`}>
                    {cert.issuer}
                    {cert.date ? ` · ${cert.date}` : ""}
                  </p>
                  {cert.credentialUrl && (
                    <a
                      href={cert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-1.5 inline-flex items-center gap-1 text-[11px] hover:underline ${accentText}`}
                    >
                      View Credential <ArrowUpRight className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      );

    case "contact": {
      const links = [
        contact.email
          ? { label: contact.email, href: `mailto:${contact.email}`, icon: Mail }
          : null,
        contact.github
          ? {
              label: "GitHub",
              href: contact.github.startsWith("http")
                ? contact.github
                : `https://github.com/${contact.github.replace(/^@/, "")}`,
              icon: Github,
            }
          : null,
        contact.linkedin
          ? {
              label: "LinkedIn",
              href: contact.linkedin.startsWith("http")
                ? contact.linkedin
                : `https://linkedin.com/in/${contact.linkedin.replace(/^@/, "")}`,
              icon: Linkedin,
            }
          : null,
        contact.website
          ? {
              label: "Website",
              href: contact.website.startsWith("http")
                ? contact.website
                : `https://${contact.website}`,
              icon: Globe,
            }
          : null,
      ].filter(Boolean) as {
        label: string;
        href: string;
        icon: React.ComponentType<{ className?: string }>;
      }[];

      return (
        <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16`}>
          <BlockHeading
            title="Contact"
            command="./connect.sh"
            isTerminal={isTerminal}
            accentText={accentText}
            accentDot={accentDot}
            justify={justify}
          />
          <div className={`mt-4 flex flex-wrap gap-2.5 ${justify}`}>
            {links.length > 0 ? (
              links.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith("mailto:") ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 rounded-lg border ${accentBorderSoft} ${pal.btnOutlineBg} px-3.5 py-2 text-xs ${pal.btnOutlineText} transition ${accentHover}`}
                >
                  <Icon className={`h-3.5 w-3.5 ${accentText}`} />
                  {label}
                </a>
              ))
            ) : (
              <p className={`text-xs ${pal.subtleText}`}>No contact links added yet.</p>
            )}
          </div>
        </section>
      );
    }

    case "contact-form":
      return (
        <ContactFormBlock
          block={block}
          pal={pal}
          surface={surface}
          align={align}
          justify={justify}
          radius={radius}
          isTerminal={isTerminal}
          accentText={accentText}
          accentDot={accentDot}
          accentButton={accentButton}
          fallbackEmail={contact.email}
          subdomainLabel={subdomainLabel}
        />
      );
  }
}

function ContactFormBlock({
  block,
  pal,
  surface,
  align,
  justify,
  radius,
  isTerminal,
  accentText,
  accentDot,
  accentButton,
  fallbackEmail,
  subdomainLabel,
}: {
  block: CanvasBlock;
  pal: ThemePalette;
  surface: string;
  align: string;
  justify: string;
  radius: string;
  isTerminal: boolean;
  accentText: string;
  accentDot: string;
  accentButton: string;
  fallbackEmail?: string;
  subdomainLabel?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setFeedback("");
    try {
      const res = await fetch("/api/portfolio/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subdomain: subdomainLabel,
          name,
          email,
          message,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        stored?: boolean;
        fallbackMailto?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setStatus("error");
        setFeedback(data.error ?? "Unable to send message.");
        return;
      }
      if (data.fallbackMailto && fallbackEmail) {
        window.location.href = `mailto:${fallbackEmail}?subject=${encodeURIComponent(
          `Portfolio message from ${name}`,
        )}&body=${encodeURIComponent(`${message}\n\n— ${name} (${email})`)}`;
      }
      setStatus("sent");
      setFeedback("Message sent! Thanks for reaching out.");
      setName("");
      setEmail("");
      setMessage("");
    } catch {
      setStatus("error");
      setFeedback("Network error. Please try again.");
    }
  };

  return (
    <section id={`section-${block.type}`} className={`${surface} ${align} scroll-mt-16 no-print`}>
      <BlockHeading
        title={block.props?.formTitle || "Send a Message"}
        command="./send_message.sh"
        isTerminal={isTerminal}
        accentText={accentText}
        accentDot={accentDot}
        justify={justify}
      />
      {block.props?.formSubtitle && (
        <p className={`mt-1.5 text-xs ${pal.mutedText}`}>{block.props.formSubtitle}</p>
      )}
      <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-left">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className={`w-full border px-3 py-2 text-xs outline-none ${radius} ${pal.inputBg}`}
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email"
            className={`w-full border px-3 py-2 text-xs outline-none ${radius} ${pal.inputBg}`}
          />
        </div>
        <textarea
          required
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write your message..."
          className={`w-full resize-none border px-3 py-2 text-xs outline-none ${radius} ${pal.inputBg}`}
        />
        <div className={`flex flex-wrap items-center gap-3 ${justify}`}>
          <button
            type="submit"
            disabled={status === "sending"}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition disabled:opacity-60 ${radius} ${accentButton}`}
          >
            {status === "sending" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : status === "sent" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {status === "sending" ? "Sending…" : status === "sent" ? "Sent" : "Send Message"}
          </button>
          {feedback && (
            <span
              className={`text-xs ${
                status === "error" ? "text-red-400" : accentText
              }`}
            >
              {feedback}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

export function PortfolioRenderer({
  content,
  graph,
  template,
  themeMode,
  fontFamily,
  showNavbar,
  showPrintButton,
  subdomainLabel,
  compact = false,
}: PortfolioRendererProps) {
  const blocks = ensureCanvasBlocks(graph);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isTerminal = template === "terminal";
  const resolvedTheme: PortfolioThemeMode =
    themeMode ?? graph.themeMode ?? "dark";
  const resolvedFont: PortfolioFont =
    isTerminal ? "mono" : fontFamily ?? graph.fontFamily ?? "sans";
  const shouldShowNav = showNavbar ?? graph.showNavbar ?? false;
  const shouldShowPrint = showPrintButton ?? graph.showPrintButton ?? false;
  const pal = resolvedTheme === "light" ? LIGHT_PALETTE : DARK_PALETTE;

  const navItems = Array.from(
    new Map(
      blocks
        .filter((b) => NAV_LABELS[b.type])
        .map((b) => [b.type, NAV_LABELS[b.type]!]),
    ).entries(),
  );

  return (
    <div
      className={`portfolio-theme-scope min-h-full ${pal.pageBg} ${pal.pageText} ${
        FONT_CLASS[resolvedFont]
      }`}
    >
      {shouldShowNav && (navItems.length > 0 || shouldShowPrint) && (
        <>
          <header
            className={`no-print sticky top-0 z-20 border-b backdrop-blur-md ${pal.navBg}`}
          >
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-3 sm:px-8">
              <a
                href="#section-hero"
                className={`truncate text-xs font-semibold tracking-tight ${pal.headingText}`}
              >
                {content.profile.displayName || subdomainLabel || "Portfolio"}
              </a>

              {/* Desktop inline anchor navigation */}
              <nav
                className={`items-center gap-3 text-[11px] ${
                  compact ? "hidden" : "hidden sm:flex"
                }`}
              >
                {navItems.map(([type, label]) => (
                  <a
                    key={type}
                    href={`#section-${type}`}
                    className={`shrink-0 transition ${pal.mutedText} ${pal.sourceHover}`}
                  >
                    {label}
                  </a>
                ))}
                {shouldShowPrint && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border ${pal.btnOutlineBorder} ${pal.btnOutlineBg} px-2.5 py-1 text-[11px] font-medium ${pal.btnOutlineText} transition`}
                    title="Print or save as PDF"
                  >
                    <Printer className="h-3 w-3" />
                    <span>PDF</span>
                  </button>
                )}
              </nav>

              {/* Mobile drawer toggle button */}
              <button
                type="button"
                aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen((v) => !v)}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition ${pal.btnOutlineBorder} ${pal.btnOutlineBg} ${pal.btnOutlineText} ${
                  compact ? "inline-flex" : "sm:hidden"
                }`}
              >
                {mobileNavOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </button>
            </div>
          </header>

          {/* Mobile slide-over drawer */}
          {mobileNavOpen && (
            <div className={`no-print fixed inset-0 z-40 ${compact ? "" : "sm:hidden"}`}>
              <div
                className="fixed inset-0 bg-black/60 backdrop-blur-xs"
                onClick={() => setMobileNavOpen(false)}
                aria-hidden="true"
              />
              <aside
                className={`fixed inset-y-0 right-0 z-50 flex w-64 max-w-[80vw] flex-col border-l shadow-2xl ${pal.pageBg} ${pal.dividerTop}`}
              >
                <div
                  className={`flex items-center justify-between border-b px-5 py-3.5 ${pal.dividerTop}`}
                >
                  <span className={`truncate text-xs font-semibold ${pal.headingText}`}>
                    {content.profile.displayName || subdomainLabel || "Navigation"}
                  </span>
                  <button
                    type="button"
                    aria-label="Close navigation"
                    onClick={() => setMobileNavOpen(false)}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md border ${pal.btnOutlineBorder} ${pal.btnOutlineBg} ${pal.btnOutlineText}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
                  {navItems.map(([type, label]) => (
                    <a
                      key={type}
                      href={`#section-${type}`}
                      onClick={() => setMobileNavOpen(false)}
                      className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${pal.bodyText} ${pal.sourceHover} ${
                        resolvedTheme === "light"
                          ? "hover:bg-zinc-100"
                          : "hover:bg-zinc-900"
                      }`}
                    >
                      {label}
                    </a>
                  ))}
                </nav>

                {shouldShowPrint && (
                  <div className={`border-t p-4 ${pal.dividerTop}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileNavOpen(false);
                        window.setTimeout(() => window.print(), 100);
                      }}
                      className={`inline-flex w-full items-center justify-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium transition ${pal.btnOutlineBorder} ${pal.btnOutlineBg} ${pal.btnOutlineText}`}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Save as PDF / Print
                    </button>
                  </div>
                )}
              </aside>
            </div>
          )}
        </>
      )}

      <div
        className={`mx-auto max-w-4xl space-y-4 ${
          compact ? "px-4 py-6" : "px-5 py-12 sm:px-8 sm:py-16"
        }`}
      >
        {blocks.map((block) => (
          <PortfolioBlockView
            key={block.id}
            block={block}
            content={content}
            template={template}
            themeMode={resolvedTheme}
            subdomainLabel={subdomainLabel}
            compact={compact}
          />
        ))}

        <footer className={`pt-8 text-center font-mono text-[11px] ${pal.footerText}`}>
          Built with UCSPyaySpace
          {subdomainLabel ? ` · ${subdomainLabel}` : ""}
        </footer>
      </div>
    </div>
  );
}

function BlockHeading({
  title,
  command,
  isTerminal,
  accentText,
  accentDot,
  justify,
}: {
  title: string;
  command: string;
  isTerminal: boolean;
  accentText: string;
  accentDot: string;
  justify: string;
}) {
  if (isTerminal) {
    return <h2 className={`text-xs font-medium ${accentText}`}>$ {command}</h2>;
  }
  return (
    <h2
      className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${accentText} ${justify}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${accentDot}`} />
      {title}
    </h2>
  );
}
