"use client";

import { useEffect, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Award,
  BadgeCheck,
  BarChart2,
  Briefcase,
  Check,
  Code2,
  Copy,
  Eye,
  FolderGit2,
  GraduationCap,
  Heading2,
  HelpCircle,
  ImageIcon,
  Layers,
  Loader2,
  Mail,
  MessageSquare,
  Minus,
  Monitor,
  Moon,
  MousePointerClick,
  Plus,
  Redo2,
  Save,
  Share2,
  Smartphone,
  Space,
  Sun,
  Trash2,
  Type,
  Undo2,
  Upload,
  User,
  Video,
  X,
} from "lucide-react";
import { CustomSelect } from "./custom-select";
import { useConfirm } from "./confirm-dialog";
import { PortfolioBlockView, PortfolioRenderer } from "./portfolio-renderer";
import {
  createBlock,
  ensureCanvasBlocks,
  type BlockAccent,
  type BlockAlign,
  type BlockColumns,
  type BlockPadding,
  type BlockSurface,
  type BlockType,
  type BuilderGraph,
  type CanvasBlock,
  type PortfolioContent,
  type PortfolioFont,
  type PortfolioTemplate,
  type PortfolioThemeMode,
  type SocialLinkItem,
} from "@/lib/portfolio";
import type { AssetCategory } from "@/lib/r2";

interface SubdomainOption {
  id: string;
  subdomain: string;
  status: string;
}

interface PortfolioBuilderProps {
  initialPortfolio: {
    id: string | null;
    subdomainId: string | null;
    template: PortfolioTemplate;
    graph: BuilderGraph;
    content: PortfolioContent;
    isPublished: boolean;
  };
  subdomains: SubdomainOption[];
  rootDomain: string;
}

interface PaletteItem {
  type: BlockType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PALETTE_GROUPS: { group: string; items: PaletteItem[] }[] = [
  {
    group: "Layout",
    items: [
      { type: "heading", label: "Heading", desc: "Title & subtitle", icon: Heading2 },
      { type: "text", label: "Paragraph", desc: "Free text block", icon: Type },
      { type: "divider", label: "Divider", desc: "Subtle hairline", icon: Minus },
      { type: "spacer", label: "Spacer", desc: "Vertical gap", icon: Space },
    ],
  },
  {
    group: "Elements",
    items: [
      { type: "badge", label: "Status Pill", desc: "Availability badge", icon: BadgeCheck },
      { type: "socials", label: "Social Links", desc: "Quick icon row", icon: Share2 },
      { type: "image", label: "Image (R2)", desc: "Banner or screenshot", icon: ImageIcon },
      { type: "video", label: "Video Demo", desc: "YouTube embed", icon: Video },
      { type: "button", label: "Button", desc: "CTA action link", icon: MousePointerClick },
      { type: "stats", label: "Stats Row", desc: "Metric counters", icon: BarChart2 },
      { type: "faq", label: "FAQ / Services", desc: "Accordion items", icon: HelpCircle },
    ],
  },
  {
    group: "Portfolio Sections",
    items: [
      { type: "hero", label: "Hero / Profile", desc: "Avatar, bio & CV", icon: User },
      { type: "skills", label: "Skills Grid", desc: "Tech stack groups", icon: Code2 },
      { type: "projects", label: "Projects Grid", desc: "Cards & live links", icon: FolderGit2 },
      { type: "experience", label: "Experience", desc: "Roles & timeline", icon: Briefcase },
      { type: "education", label: "Education", desc: "University & degree", icon: GraduationCap },
      { type: "certifications", label: "Certifications", desc: "Awards & badges", icon: Award },
      { type: "contact", label: "Contact Links", desc: "Email & socials", icon: Mail },
      { type: "contact-form", label: "Message Form", desc: "Direct recruiter form", icon: MessageSquare },
    ],
  },
];

const TEMPLATE_OPTIONS = [
  { value: "minimal-dark", label: "Minimal Dark" },
  { value: "bento", label: "Bento Grid" },
  { value: "terminal", label: "Terminal CLI" },
];

const SOCIAL_PLATFORM_OPTIONS: { value: SocialLinkItem["platform"]; label: string }[] = [
  { value: "github", label: "GitHub" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "telegram", label: "Telegram" },
  { value: "facebook", label: "Facebook" },
  { value: "youtube", label: "YouTube" },
  { value: "x", label: "X / Twitter" },
  { value: "website", label: "Website" },
  { value: "email", label: "Email" },
];

const ACCENTS: { value: BlockAccent; swatch: string }[] = [
  { value: "cyan", swatch: "bg-cyan-400" },
  { value: "emerald", swatch: "bg-emerald-400" },
  { value: "violet", swatch: "bg-violet-400" },
  { value: "amber", swatch: "bg-amber-400" },
  { value: "rose", swatch: "bg-rose-400" },
  { value: "zinc", swatch: "bg-zinc-300" },
];

const FONT_CLASS: Record<PortfolioFont, string> = {
  sans: "font-sans",
  mono: "font-mono",
  serif: "font-serif",
};

type DragPayload =
  | { source: "palette"; blockType: BlockType }
  | { source: "canvas"; blockId: string };

export function PortfolioBuilder({
  initialPortfolio,
  subdomains,
  rootDomain,
}: PortfolioBuilderProps) {
  const confirm = useConfirm();

  const [blocks, setBlocks] = useState<CanvasBlock[]>(() =>
    ensureCanvasBlocks(initialPortfolio.graph),
  );
  const [pastBlocks, setPastBlocks] = useState<CanvasBlock[][]>([]);
  const [futureBlocks, setFutureBlocks] = useState<CanvasBlock[][]>([]);

  const [content, setContent] = useState<PortfolioContent>(initialPortfolio.content);
  const [template, setTemplate] = useState<PortfolioTemplate>(initialPortfolio.template);
  const [portfolioTheme, setPortfolioTheme] = useState<PortfolioThemeMode>(
    initialPortfolio.graph.themeMode ?? "dark",
  );
  const [fontFamily, setFontFamily] = useState<PortfolioFont>(
    initialPortfolio.graph.fontFamily ?? "sans",
  );
  const [showNavbar, setShowNavbar] = useState<boolean>(
    initialPortfolio.graph.showNavbar ?? true,
  );
  const [showPrintButton, setShowPrintButton] = useState<boolean>(
    initialPortfolio.graph.showPrintButton ?? true,
  );

  const [localSubdomains, setLocalSubdomains] = useState<SubdomainOption[]>(subdomains);
  const [subdomainId, setSubdomainId] = useState<string>(
    initialPortfolio.subdomainId ?? subdomains[0]?.id ?? "",
  );
  const [isPublished, setIsPublished] = useState(initialPortfolio.isPublished);

  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimName, setClaimName] = useState("");
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    () => ensureCanvasBlocks(initialPortfolio.graph)[0]?.id ?? null,
  );
  const [inspectorTab, setInspectorTab] = useState<"content" | "style" | "page">("content");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [fullPreview, setFullPreview] = useState(false);

  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) ?? null;
  const selectedSub = localSubdomains.find((s) => s.id === subdomainId) ?? null;

  const showNotice = (type: "ok" | "err", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  // --- Undo / Redo History ---
  const commitBlocks = (updater: (prev: CanvasBlock[]) => CanvasBlock[]) => {
    setBlocks((prev) => {
      const next = updater(prev);
      setPastBlocks((h) => [...h.slice(-24), prev]);
      setFutureBlocks([]);
      return next;
    });
  };

  const handleUndo = () => {
    if (pastBlocks.length === 0) return;
    const previous = pastBlocks[pastBlocks.length - 1];
    setPastBlocks((h) => h.slice(0, -1));
    setFutureBlocks((f) => [blocks, ...f.slice(0, 24)]);
    setBlocks(previous);
    showNotice("ok", "Undid last layout change.");
  };

  const handleRedo = () => {
    if (futureBlocks.length === 0) return;
    const next = futureBlocks[0];
    setFutureBlocks((f) => f.slice(1));
    setPastBlocks((h) => [...h.slice(-24), blocks]);
    setBlocks(next);
    showNotice("ok", "Redid layout change.");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // --- Block CRUD ---
  const addBlockAt = (type: BlockType, index?: number) => {
    const fresh = createBlock(type);
    commitBlocks((prev) => {
      const next = [...prev];
      const pos = typeof index === "number" ? Math.max(0, Math.min(next.length, index)) : next.length;
      next.splice(pos, 0, fresh);
      return next;
    });
    setSelectedBlockId(fresh.id);
    setInspectorTab("content");
  };

  const updateSelectedBlock = (updater: (b: CanvasBlock) => CanvasBlock) => {
    if (!selectedBlockId) return;
    setBlocks((prev) => prev.map((b) => (b.id === selectedBlockId ? updater(b) : b)));
  };

  const duplicateBlock = (id: string) => {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const orig = blocks[idx];
    const clone: CanvasBlock = {
      ...orig,
      id: `blk-${crypto.randomUUID().slice(0, 8)}`,
      label: `${orig.label} (Copy)`,
      style: { ...orig.style },
      props: orig.props ? JSON.parse(JSON.stringify(orig.props)) : undefined,
    };
    commitBlocks((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
    setSelectedBlockId(clone.id);
  };

  const removeBlock = async (id: string) => {
    const target = blocks.find((b) => b.id === id);
    if (!target) return;
    const ok = await confirm({
      title: "Delete component?",
      description: "This removes the block from your portfolio canvas.",
      highlight: target.label,
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;
    commitBlocks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      if (selectedBlockId === id) {
        setSelectedBlockId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const moveBlock = (id: string, delta: -1 | 1) => {
    const idx = blocks.findIndex((b) => b.id === id);
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= blocks.length) return;
    commitBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  // --- Drag & Drop Handlers ---
  const handleCanvasDrop = (targetIndex: number) => {
    if (!dragPayload) return;
    if (dragPayload.source === "palette") {
      addBlockAt(dragPayload.blockType, targetIndex);
    } else {
      const fromIdx = blocks.findIndex((b) => b.id === dragPayload.blockId);
      if (fromIdx !== -1) {
        const moved = blocks[fromIdx];
        commitBlocks((prev) => {
          const next = [...prev];
          const [item] = next.splice(fromIdx, 1);
          const adjusted = fromIdx < targetIndex ? targetIndex - 1 : targetIndex;
          next.splice(Math.max(0, Math.min(next.length, adjusted)), 0, item);
          return next;
        });
        setSelectedBlockId(moved.id);
      }
    }
    setDragPayload(null);
    setDropIndex(null);
  };

  // --- R2 Upload ---
  const uploadToR2 = async (
    file: File,
    category: AssetCategory,
    fieldKey: string,
    onSuccess: (url: string) => void,
  ) => {
    setUploadingField(fieldKey);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        showNotice("err", data.error ?? "Upload failed.");
        return;
      }
      onSuccess(data.url);
      showNotice("ok", "Uploaded to Cloudflare R2.");
    } catch {
      showNotice("err", "Network error during upload.");
    } finally {
      setUploadingField(null);
    }
  };

  // --- Save / Publish ---
  const persistPortfolio = async (publish: boolean, overrideSubdomainId?: string) => {
    const activeSubId = overrideSubdomainId ?? subdomainId;
    if (publish && !activeSubId) {
      setClaimError(null);
      setShowClaimModal(true);
      return;
    }
    setSaving(true);
    try {
      const nextGraph: BuilderGraph = {
        ...initialPortfolio.graph,
        blocks,
        themeMode: portfolioTheme,
        fontFamily,
        showNavbar,
        showPrintButton,
      };
      const res = await fetch("/api/portfolio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subdomainId: activeSubId || null,
          template,
          graph: nextGraph,
          content,
          isPublished: publish,
        }),
      });
      const data = (await res.json()) as { error?: string; subdomain?: string | null };
      if (!res.ok) {
        showNotice("err", data.error ?? "Failed to save portfolio.");
        return;
      }
      setIsPublished(publish);
      showNotice(
        "ok",
        publish && data.subdomain
          ? `Published live to ${data.subdomain}.${rootDomain}`
          : "Draft saved.",
      );
    } catch {
      showNotice("err", "Network error while saving.");
    } finally {
      setSaving(false);
    }
  };

  const handleClaimAndPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = claimName.trim().toLowerCase();
    if (!cleaned) {
      setClaimError("Enter a subdomain name.");
      return;
    }
    setClaiming(true);
    setClaimError(null);
    try {
      const res = await fetch("/api/subdomains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "builder",
          subdomain: cleaned,
          title: content.profile.displayName || `${cleaned} Portfolio`,
          showInShowcase: true,
        }),
      });
      const data = (await res.json()) as {
        id?: string;
        subdomain?: string;
        status?: string;
        error?: string;
      };
      if (!res.ok || !data.id || !data.subdomain) {
        setClaimError(data.error ?? "Could not claim subdomain.");
        return;
      }
      const created: SubdomainOption = {
        id: data.id,
        subdomain: data.subdomain,
        status: data.status ?? "active",
      };
      setLocalSubdomains((prev) => [created, ...prev]);
      setSubdomainId(created.id);
      setShowClaimModal(false);
      setClaimName("");
      await persistPortfolio(true, created.id);
    } catch {
      setClaimError("Network error while claiming subdomain.");
    } finally {
      setClaiming(false);
    }
  };

  // --- Right Inspector: Content ---
  const renderContentInspector = () => {
    if (!selectedBlock) {
      return (
        <p className="text-xs text-zinc-500">
          Select a component on the canvas to edit its properties.
        </p>
      );
    }

    switch (selectedBlock.type) {
      case "heading":
        return (
          <div className="space-y-3">
            <Field label="Heading Title">
              <input
                value={selectedBlock.props?.title ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, title: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            <Field label="Subtitle">
              <textarea
                rows={2}
                value={selectedBlock.props?.subtitle ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, subtitle: e.target.value },
                  }))
                }
                className="ff-input resize-none"
              />
            </Field>
          </div>
        );

      case "text":
        return (
          <Field label="Paragraph Content">
            <textarea
              rows={5}
              value={selectedBlock.props?.body ?? ""}
              onChange={(e) =>
                updateSelectedBlock((b) => ({
                  ...b,
                  props: { ...b.props, body: e.target.value },
                }))
              }
              className="ff-input resize-none"
            />
          </Field>
        );

      case "badge":
        return (
          <Field label="Badge Text">
            <input
              value={selectedBlock.props?.badgeText ?? ""}
              onChange={(e) =>
                updateSelectedBlock((b) => ({
                  ...b,
                  props: { ...b.props, badgeText: e.target.value },
                }))
              }
              className="ff-input"
            />
          </Field>
        );

      case "socials": {
        const socials = selectedBlock.props?.socials ?? [];
        return (
          <div className="space-y-3">
            {socials.map((item, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
              >
                <div className="flex items-center gap-2">
                  <select
                    value={item.platform}
                    onChange={(e) => {
                      const next = [...socials];
                      next[idx] = {
                        ...item,
                        platform: e.target.value as SocialLinkItem["platform"],
                      };
                      updateSelectedBlock((b) => ({
                        ...b,
                        props: { ...b.props, socials: next },
                      }));
                    }}
                    className="ff-input flex-1"
                  >
                    {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedBlock((b) => ({
                        ...b,
                        props: {
                          ...b.props,
                          socials: socials.filter((_, i) => i !== idx),
                        },
                      }))
                    }
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={item.label}
                  placeholder="Label"
                  onChange={(e) => {
                    const next = [...socials];
                    next[idx] = { ...item, label: e.target.value };
                    updateSelectedBlock((b) => ({
                      ...b,
                      props: { ...b.props, socials: next },
                    }));
                  }}
                  className="ff-input"
                />
                <input
                  value={item.url}
                  placeholder="https://... or email"
                  onChange={(e) => {
                    const next = [...socials];
                    next[idx] = { ...item, url: e.target.value };
                    updateSelectedBlock((b) => ({
                      ...b,
                      props: { ...b.props, socials: next },
                    }));
                  }}
                  className="ff-input font-mono"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                updateSelectedBlock((b) => ({
                  ...b,
                  props: {
                    ...b.props,
                    socials: [
                      ...socials,
                      { platform: "github", label: "GitHub", url: "" },
                    ],
                  },
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add Social Link
            </button>
          </div>
        );
      }

      case "video":
        return (
          <div className="space-y-3">
            <Field label="Section Title">
              <input
                value={selectedBlock.props?.title ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, title: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            <Field label="YouTube URL">
              <input
                value={selectedBlock.props?.videoUrl ?? ""}
                placeholder="https://www.youtube.com/watch?v=..."
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, videoUrl: e.target.value },
                  }))
                }
                className="ff-input font-mono"
              />
            </Field>
            <Field label="Caption">
              <textarea
                rows={2}
                value={selectedBlock.props?.videoCaption ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, videoCaption: e.target.value },
                  }))
                }
                className="ff-input resize-none"
              />
            </Field>
          </div>
        );

      case "faq": {
        const faqs = selectedBlock.props?.faqs ?? [];
        return (
          <div className="space-y-3">
            <Field label="Section Title">
              <input
                value={selectedBlock.props?.title ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, title: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            {faqs.map((item, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
              >
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedBlock((b) => ({
                        ...b,
                        props: {
                          ...b.props,
                          faqs: faqs.filter((_, i) => i !== idx),
                        },
                      }))
                    }
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={item.question}
                  placeholder="Question"
                  onChange={(e) => {
                    const next = [...faqs];
                    next[idx] = { ...item, question: e.target.value };
                    updateSelectedBlock((b) => ({
                      ...b,
                      props: { ...b.props, faqs: next },
                    }));
                  }}
                  className="ff-input"
                />
                <textarea
                  rows={2}
                  value={item.answer}
                  placeholder="Answer"
                  onChange={(e) => {
                    const next = [...faqs];
                    next[idx] = { ...item, answer: e.target.value };
                    updateSelectedBlock((b) => ({
                      ...b,
                      props: { ...b.props, faqs: next },
                    }));
                  }}
                  className="ff-input resize-none"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                updateSelectedBlock((b) => ({
                  ...b,
                  props: {
                    ...b.props,
                    faqs: [
                      ...faqs,
                      { question: "New question?", answer: "Write your answer here." },
                    ],
                  },
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add FAQ Item
            </button>
          </div>
        );
      }

      case "button":
        return (
          <div className="space-y-3">
            <Field label="Button Label">
              <input
                value={selectedBlock.props?.buttonLabel ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, buttonLabel: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            <Field label="Target URL">
              <input
                value={selectedBlock.props?.buttonUrl ?? ""}
                placeholder="https://..."
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, buttonUrl: e.target.value },
                  }))
                }
                className="ff-input font-mono"
              />
            </Field>
          </div>
        );

      case "image":
        return (
          <div className="space-y-3">
            <UploadControl
              label="Image (Cloudflare R2 · max 2 MB)"
              accept="image/webp,image/png,image/jpeg"
              uploading={uploadingField === selectedBlock.id}
              currentUrl={selectedBlock.props?.imageUrl ?? ""}
              onFile={(file) =>
                uploadToR2(file, "project", selectedBlock.id, (url) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, imageUrl: url },
                  })),
                )
              }
              onClear={() =>
                updateSelectedBlock((b) => ({
                  ...b,
                  props: { ...b.props, imageUrl: "" },
                }))
              }
            />
            <Field label="Caption">
              <input
                value={selectedBlock.props?.imageCaption ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, imageCaption: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
          </div>
        );

      case "spacer":
        return (
          <Field label={`Height: ${selectedBlock.props?.spacerHeight ?? 32}px`}>
            <input
              type="range"
              min={8}
              max={140}
              step={4}
              value={selectedBlock.props?.spacerHeight ?? 32}
              onChange={(e) =>
                updateSelectedBlock((b) => ({
                  ...b,
                  props: { ...b.props, spacerHeight: Number(e.target.value) },
                }))
              }
              className="w-full accent-cyan-400"
            />
          </Field>
        );

      case "divider":
        return (
          <p className="text-xs text-zinc-500">
            Subtle horizontal divider. Adjust accent color in the Style tab.
          </p>
        );

      case "stats": {
        const stats = selectedBlock.props?.stats ?? [];
        return (
          <div className="space-y-3">
            {stats.map((st, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2"
              >
                <input
                  value={st.value}
                  placeholder="12+"
                  onChange={(e) => {
                    const next = [...stats];
                    next[idx] = { ...st, value: e.target.value };
                    updateSelectedBlock((b) => ({
                      ...b,
                      props: { ...b.props, stats: next },
                    }));
                  }}
                  className="ff-input w-20 font-mono"
                />
                <input
                  value={st.label}
                  placeholder="Label"
                  onChange={(e) => {
                    const next = [...stats];
                    next[idx] = { ...st, label: e.target.value };
                    updateSelectedBlock((b) => ({
                      ...b,
                      props: { ...b.props, stats: next },
                    }));
                  }}
                  className="ff-input flex-1"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedBlock((b) => ({
                      ...b,
                      props: {
                        ...b.props,
                        stats: stats.filter((_, i) => i !== idx),
                      },
                    }))
                  }
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                updateSelectedBlock((b) => ({
                  ...b,
                  props: {
                    ...b.props,
                    stats: [...stats, { value: "0", label: "Metric" }],
                  },
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add Stat
            </button>
          </div>
        );
      }

      case "hero":
        return (
          <div className="space-y-3">
            <Field label="Display Name">
              <input
                value={content.profile.displayName}
                onChange={(e) =>
                  setContent((p) => ({
                    ...p,
                    profile: { ...p.profile, displayName: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            <Field label="Headline">
              <input
                value={content.profile.headline}
                onChange={(e) =>
                  setContent((p) => ({
                    ...p,
                    profile: { ...p.profile, headline: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            <Field label="Bio">
              <textarea
                rows={3}
                value={content.profile.bio}
                onChange={(e) =>
                  setContent((p) => ({
                    ...p,
                    profile: { ...p.profile, bio: e.target.value },
                  }))
                }
                className="ff-input resize-none"
              />
            </Field>
            <Field label="Location">
              <input
                value={content.profile.location}
                onChange={(e) =>
                  setContent((p) => ({
                    ...p,
                    profile: { ...p.profile, location: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={content.profile.availableForWork}
                onChange={(e) =>
                  setContent((p) => ({
                    ...p,
                    profile: { ...p.profile, availableForWork: e.target.checked },
                  }))
                }
                className="accent-cyan-400"
              />
              Show &quot;Open to work&quot; badge
            </label>
            <UploadControl
              label="Avatar (R2 · max 2 MB)"
              accept="image/webp,image/png,image/jpeg"
              uploading={uploadingField === "avatar"}
              currentUrl={content.profile.avatarUrl}
              onFile={(file) =>
                uploadToR2(file, "avatar", "avatar", (url) =>
                  setContent((p) => ({
                    ...p,
                    profile: { ...p.profile, avatarUrl: url },
                  })),
                )
              }
              onClear={() =>
                setContent((p) => ({
                  ...p,
                  profile: { ...p.profile, avatarUrl: "" },
                }))
              }
            />
            <UploadControl
              label="Resume PDF (R2 · max 5 MB)"
              accept="application/pdf"
              uploading={uploadingField === "resume"}
              currentUrl={content.profile.resumeUrl}
              onFile={(file) =>
                uploadToR2(file, "resume", "resume", (url) =>
                  setContent((p) => ({
                    ...p,
                    profile: { ...p.profile, resumeUrl: url },
                  })),
                )
              }
              onClear={() =>
                setContent((p) => ({
                  ...p,
                  profile: { ...p.profile, resumeUrl: "" },
                }))
              }
            />
          </div>
        );

      case "skills":
        return (
          <div className="space-y-3">
            {content.skills.groups.map((grp, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    value={grp.name}
                    onChange={(e) => {
                      const next = [...content.skills.groups];
                      next[idx] = { ...grp, name: e.target.value };
                      setContent((p) => ({ ...p, skills: { groups: next } }));
                    }}
                    className="ff-input flex-1"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setContent((p) => ({
                        ...p,
                        skills: { groups: p.skills.groups.filter((_, i) => i !== idx) },
                      }))
                    }
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={grp.items.join(", ")}
                  placeholder="TypeScript, Flutter, Next.js"
                  onChange={(e) => {
                    const next = [...content.skills.groups];
                    next[idx] = {
                      ...grp,
                      items: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                    };
                    setContent((p) => ({ ...p, skills: { groups: next } }));
                  }}
                  className="ff-input"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setContent((p) => ({
                  ...p,
                  skills: { groups: [...p.skills.groups, { name: "New Group", items: [] }] },
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add Skill Group
            </button>
          </div>
        );

      case "projects":
        return (
          <div className="space-y-3">
            {content.projects.map((proj, idx) => (
              <div
                key={proj.id}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-zinc-500">
                    Project #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setContent((p) => ({
                        ...p,
                        projects: p.projects.filter((x) => x.id !== proj.id),
                      }))
                    }
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={proj.title}
                  placeholder="Title"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      projects: p.projects.map((x) =>
                        x.id === proj.id ? { ...x, title: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <textarea
                  rows={2}
                  value={proj.description}
                  placeholder="Description"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      projects: p.projects.map((x) =>
                        x.id === proj.id ? { ...x, description: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input resize-none"
                />
                <input
                  value={proj.tech.join(", ")}
                  placeholder="Tech tags (comma separated)"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      projects: p.projects.map((x) =>
                        x.id === proj.id
                          ? { ...x, tech: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }
                          : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={proj.liveUrl}
                  placeholder="Live URL"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      projects: p.projects.map((x) =>
                        x.id === proj.id ? { ...x, liveUrl: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input font-mono"
                />
                <input
                  value={proj.repoUrl}
                  placeholder="GitHub URL"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      projects: p.projects.map((x) =>
                        x.id === proj.id ? { ...x, repoUrl: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input font-mono"
                />
                <UploadControl
                  label="Cover Image (R2)"
                  accept="image/webp,image/png,image/jpeg"
                  uploading={uploadingField === proj.id}
                  currentUrl={proj.imageUrl}
                  onFile={(file) =>
                    uploadToR2(file, "project", proj.id, (url) =>
                      setContent((p) => ({
                        ...p,
                        projects: p.projects.map((x) =>
                          x.id === proj.id ? { ...x, imageUrl: url } : x,
                        ),
                      })),
                    )
                  }
                  onClear={() =>
                    setContent((p) => ({
                      ...p,
                      projects: p.projects.map((x) =>
                        x.id === proj.id ? { ...x, imageUrl: "" } : x,
                      ),
                    }))
                  }
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setContent((p) => ({
                  ...p,
                  projects: [
                    ...p.projects,
                    {
                      id: `proj-${crypto.randomUUID().slice(0, 6)}`,
                      title: "New Project",
                      description: "",
                      tech: [],
                      liveUrl: "",
                      repoUrl: "",
                      imageUrl: "",
                    },
                  ],
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add Project
            </button>
          </div>
        );

      case "experience":
        return (
          <div className="space-y-3">
            {content.experience.map((item) => (
              <div
                key={item.id}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
              >
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setContent((p) => ({
                        ...p,
                        experience: p.experience.filter((x) => x.id !== item.id),
                      }))
                    }
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={item.role}
                  placeholder="Role"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      experience: p.experience.map((x) =>
                        x.id === item.id ? { ...x, role: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={item.company}
                  placeholder="Company / Club"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      experience: p.experience.map((x) =>
                        x.id === item.id ? { ...x, company: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={item.period}
                  placeholder="2025 — Present"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      experience: p.experience.map((x) =>
                        x.id === item.id ? { ...x, period: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <textarea
                  rows={2}
                  value={item.description}
                  placeholder="Highlights"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      experience: p.experience.map((x) =>
                        x.id === item.id ? { ...x, description: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input resize-none"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setContent((p) => ({
                  ...p,
                  experience: [
                    ...p.experience,
                    { id: `exp-${crypto.randomUUID().slice(0, 6)}`, role: "Developer", company: "", period: "", description: "" },
                  ],
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add Experience
            </button>
          </div>
        );

      case "education":
        return (
          <div className="space-y-3">
            {content.education.map((item) => (
              <div
                key={item.id}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
              >
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setContent((p) => ({
                        ...p,
                        education: p.education.filter((x) => x.id !== item.id),
                      }))
                    }
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={item.school}
                  placeholder="University"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      education: p.education.map((x) =>
                        x.id === item.id ? { ...x, school: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={item.degree}
                  placeholder="Degree"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      education: p.education.map((x) =>
                        x.id === item.id ? { ...x, degree: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={item.period}
                  placeholder="2022 — Present"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      education: p.education.map((x) =>
                        x.id === item.id ? { ...x, period: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <textarea
                  rows={2}
                  value={item.details}
                  placeholder="Details"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      education: p.education.map((x) =>
                        x.id === item.id ? { ...x, details: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input resize-none"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setContent((p) => ({
                  ...p,
                  education: [
                    ...p.education,
                    { id: `edu-${crypto.randomUUID().slice(0, 6)}`, school: "University of Computer Studies, Pyay", degree: "", period: "", details: "" },
                  ],
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add Education
            </button>
          </div>
        );

      case "certifications": {
        const certs = content.certifications ?? [];
        return (
          <div className="space-y-3">
            {certs.map((cert) => (
              <div
                key={cert.id}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
              >
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setContent((p) => ({
                        ...p,
                        certifications: (p.certifications ?? []).filter((x) => x.id !== cert.id),
                      }))
                    }
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={cert.title}
                  placeholder="Certificate Title"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      certifications: (p.certifications ?? []).map((x) =>
                        x.id === cert.id ? { ...x, title: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={cert.issuer}
                  placeholder="Issuer (e.g. Coursera)"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      certifications: (p.certifications ?? []).map((x) =>
                        x.id === cert.id ? { ...x, issuer: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={cert.date}
                  placeholder="2026"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      certifications: (p.certifications ?? []).map((x) =>
                        x.id === cert.id ? { ...x, date: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input"
                />
                <input
                  value={cert.credentialUrl}
                  placeholder="Credential URL (optional)"
                  onChange={(e) =>
                    setContent((p) => ({
                      ...p,
                      certifications: (p.certifications ?? []).map((x) =>
                        x.id === cert.id ? { ...x, credentialUrl: e.target.value } : x,
                      ),
                    }))
                  }
                  className="ff-input font-mono"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setContent((p) => ({
                  ...p,
                  certifications: [
                    ...(p.certifications ?? []),
                    {
                      id: `cert-${crypto.randomUUID().slice(0, 6)}`,
                      title: "New Certificate",
                      issuer: "",
                      date: "2026",
                      credentialUrl: "",
                    },
                  ],
                }))
              }
              className="ff-dashed-btn"
            >
              <Plus className="h-3.5 w-3.5" /> Add Certification
            </button>
          </div>
        );
      }

      case "contact":
        return (
          <div className="space-y-3">
            <Field label="Email">
              <input
                value={content.contact.email}
                onChange={(e) =>
                  setContent((p) => ({ ...p, contact: { ...p.contact, email: e.target.value } }))
                }
                className="ff-input"
              />
            </Field>
            <Field label="GitHub">
              <input
                value={content.contact.github}
                onChange={(e) =>
                  setContent((p) => ({ ...p, contact: { ...p.contact, github: e.target.value } }))
                }
                className="ff-input font-mono"
              />
            </Field>
            <Field label="LinkedIn">
              <input
                value={content.contact.linkedin}
                onChange={(e) =>
                  setContent((p) => ({ ...p, contact: { ...p.contact, linkedin: e.target.value } }))
                }
                className="ff-input font-mono"
              />
            </Field>
            <Field label="Website">
              <input
                value={content.contact.website}
                onChange={(e) =>
                  setContent((p) => ({ ...p, contact: { ...p.contact, website: e.target.value } }))
                }
                className="ff-input font-mono"
              />
            </Field>
          </div>
        );

      case "contact-form":
        return (
          <div className="space-y-3">
            <Field label="Form Title">
              <input
                value={selectedBlock.props?.formTitle ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, formTitle: e.target.value },
                  }))
                }
                className="ff-input"
              />
            </Field>
            <Field label="Subtitle">
              <textarea
                rows={2}
                value={selectedBlock.props?.formSubtitle ?? ""}
                onChange={(e) =>
                  updateSelectedBlock((b) => ({
                    ...b,
                    props: { ...b.props, formSubtitle: e.target.value },
                  }))
                }
                className="ff-input resize-none"
              />
            </Field>
            <p className="text-[11px] text-zinc-500">
              Recruiter messages submit to <code className="font-mono">/api/portfolio/contact</code> and fall back to your Contact email if needed.
            </p>
          </div>
        );
    }
  };

  // --- Right Inspector: Style ---
  const renderStyleInspector = () => {
    if (!selectedBlock) {
      return (
        <p className="text-xs text-zinc-500">
          Select a component on the canvas to customize its style.
        </p>
      );
    }
    const st = selectedBlock.style;
    const setStyle = <K extends keyof typeof st>(key: K, val: (typeof st)[K]) => {
      updateSelectedBlock((b) => ({ ...b, style: { ...b.style, [key]: val } }));
    };

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-zinc-400">Alignment</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            {(
              [
                { value: "left", icon: AlignLeft },
                { value: "center", icon: AlignCenter },
                { value: "right", icon: AlignRight },
              ] as { value: BlockAlign; icon: React.ComponentType<{ className?: string }> }[]
            ).map(({ value, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setStyle("align", value)}
                className={`flex items-center justify-center rounded-md py-1.5 transition ${
                  st.align === value
                    ? "bg-zinc-800 text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-zinc-400">Surface</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-[11px]">
            {(["transparent", "card", "bordered"] as BlockSurface[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStyle("surface", s)}
                className={`rounded-md py-1.5 capitalize transition ${
                  st.surface === s
                    ? "bg-zinc-800 text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {s === "transparent" ? "None" : s}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-zinc-400">Padding</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-[11px]">
            {(["sm", "md", "lg"] as BlockPadding[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setStyle("padding", p)}
                className={`rounded-md py-1.5 uppercase transition ${
                  st.padding === p
                    ? "bg-zinc-800 text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-zinc-400">Corner Radius</span>
          <div className="grid grid-cols-4 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1 font-mono text-[10px]">
            {(["none", "md", "xl", "2xl"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setStyle("rounded", r)}
                className={`rounded-md py-1.5 transition ${
                  st.rounded === r
                    ? "bg-zinc-800 text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {(selectedBlock.type === "projects" ||
          selectedBlock.type === "skills" ||
          selectedBlock.type === "stats" ||
          selectedBlock.type === "experience" ||
          selectedBlock.type === "education" ||
          selectedBlock.type === "certifications") && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-zinc-400">Grid Columns</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1 font-mono text-xs">
              {([1, 2, 3] as BlockColumns[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setStyle("columns", c)}
                  className={`rounded-md py-1.5 transition ${
                    st.columns === c
                      ? "bg-zinc-800 text-cyan-300"
                      : "text-zinc-500 hover:text-zinc-200"
                  }`}
                >
                  {c} col
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-zinc-400">Accent Color</span>
          <div className="flex items-center gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a.value}
                type="button"
                onClick={() => setStyle("accent", a.value)}
                title={a.value}
                className={`h-6 w-6 rounded-full ${a.swatch} transition ${
                  st.accent === a.value
                    ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-900"
                    : "opacity-60 hover:opacity-100"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  };

  // --- Right Inspector: Page / SEO / Typography ---
  const renderPageInspector = () => {
    const seo = content.seo ?? { title: "", description: "", ogImageUrl: "" };
    const previewTitle = seo.title.trim() || `${content.profile.displayName} — Portfolio`;
    const previewDesc =
      seo.description.trim() || content.profile.headline || content.profile.bio;
    const previewImg = seo.ogImageUrl.trim() || content.profile.avatarUrl;

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-zinc-400">Font Pairing</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-xs">
            {(["sans", "mono", "serif"] as PortfolioFont[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFontFamily(f)}
                className={`rounded-md py-1.5 capitalize transition ${FONT_CLASS[f]} ${
                  fontFamily === f
                    ? "bg-zinc-800 text-cyan-300"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
          <label className="flex items-center justify-between text-xs text-zinc-300">
            <span>Sticky Anchor Navbar</span>
            <input
              type="checkbox"
              checked={showNavbar}
              onChange={(e) => setShowNavbar(e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-zinc-300">
            <span>Save as PDF / Print Button</span>
            <input
              type="checkbox"
              checked={showPrintButton}
              onChange={(e) => setShowPrintButton(e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
        </div>

        <div className="space-y-3 border-t border-zinc-800 pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            SEO & OpenGraph Preview
          </p>
          <Field label="Meta Title">
            <input
              value={seo.title}
              placeholder={`${content.profile.displayName} — Portfolio`}
              onChange={(e) =>
                setContent((p) => ({
                  ...p,
                  seo: { ...(p.seo ?? { title: "", description: "", ogImageUrl: "" }), title: e.target.value },
                }))
              }
              className="ff-input"
            />
          </Field>
          <Field label="Meta Description">
            <textarea
              rows={2}
              value={seo.description}
              placeholder="Short summary for search & social shares"
              onChange={(e) =>
                setContent((p) => ({
                  ...p,
                  seo: { ...(p.seo ?? { title: "", description: "", ogImageUrl: "" }), description: e.target.value },
                }))
              }
              className="ff-input resize-none"
            />
          </Field>
          <UploadControl
            label="Social Share Cover (R2 · max 2 MB)"
            accept="image/webp,image/png,image/jpeg"
            uploading={uploadingField === "ogImage"}
            currentUrl={seo.ogImageUrl}
            onFile={(file) =>
              uploadToR2(file, "project", "ogImage", (url) =>
                setContent((p) => ({
                  ...p,
                  seo: { ...(p.seo ?? { title: "", description: "", ogImageUrl: "" }), ogImageUrl: url },
                })),
              )
            }
            onClear={() =>
              setContent((p) => ({
                ...p,
                seo: { ...(p.seo ?? { title: "", description: "", ogImageUrl: "" }), ogImageUrl: "" },
              }))
            }
          />

          <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950">
            {previewImg && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewImg} alt="OG preview" className="h-28 w-full object-cover" />
            )}
            <div className="p-2.5">
              <p className="font-mono text-[10px] text-zinc-500">
                {selectedSub ? `${selectedSub.subdomain}.${rootDomain}` : rootDomain}
              </p>
              <p className="truncate text-xs font-semibold text-zinc-100">{previewTitle}</p>
              <p className="line-clamp-2 text-[11px] text-zinc-400">{previewDesc}</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Studio Top Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <Layers className="h-4 w-4 shrink-0 text-cyan-400" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-zinc-100">
                Visual Portfolio Studio
              </h1>
              {isPublished && (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                  LIVE
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            <button
              type="button"
              disabled={pastBlocks.length === 0}
              onClick={handleUndo}
              title="Undo (Cmd+Z)"
              className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={futureBlocks.length === 0}
              onClick={handleRedo}
              title="Redo (Cmd+Shift+Z)"
              className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            <button
              type="button"
              onClick={() => setPreviewDevice("desktop")}
              className={`rounded-md p-1.5 transition ${
                previewDevice === "desktop"
                  ? "bg-zinc-800 text-cyan-300"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
              title="Desktop preview"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice("mobile")}
              className={`rounded-md p-1.5 transition ${
                previewDevice === "mobile"
                  ? "bg-zinc-800 text-cyan-300"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
              title="Mobile preview"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            <button
              type="button"
              onClick={() => setPortfolioTheme("dark")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                portfolioTheme === "dark"
                  ? "bg-zinc-800 text-cyan-300"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
              title="Portfolio dark theme"
            >
              <Moon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dark</span>
            </button>
            <button
              type="button"
              onClick={() => setPortfolioTheme("light")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                portfolioTheme === "light"
                  ? "bg-zinc-800 text-amber-400"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
              title="Portfolio light theme"
            >
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Light</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFullPreview((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              fullPreview
                ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {fullPreview ? "Back to Editor" : "Preview"}
          </button>

          <div className="w-36">
            <CustomSelect
              value={template}
              onChange={(val) => setTemplate(val as PortfolioTemplate)}
              options={TEMPLATE_OPTIONS}
              placeholder="Theme"
            />
          </div>

          {localSubdomains.length > 0 ? (
            <div className="w-44">
              <CustomSelect
                value={subdomainId}
                onChange={setSubdomainId}
                options={localSubdomains.map((s) => ({
                  value: s.id,
                  label: `${s.subdomain}.${rootDomain}`,
                }))}
                placeholder="Subdomain"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setClaimError(null);
                setShowClaimModal(true);
              }}
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
            >
              Claim subdomain
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => persistPortfolio(isPublished)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => persistPortfolio(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Publish
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-4 py-2 text-xs ${
            notice.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          {notice.text}
        </div>
      )}

      {fullPreview ? (
        <div className="flex justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <div
            className={`w-full overflow-hidden rounded-xl border border-zinc-800 transition-all ${
              previewDevice === "mobile" ? "max-w-[390px]" : "max-w-full"
            }`}
          >
            <PortfolioRenderer
              content={content}
              graph={{
                ...initialPortfolio.graph,
                blocks,
                themeMode: portfolioTheme,
                fontFamily,
                showNavbar,
                showPrintButton,
              }}
              template={template}
              themeMode={portfolioTheme}
              fontFamily={fontFamily}
              showNavbar={showNavbar}
              showPrintButton={showPrintButton}
              subdomainLabel={
                selectedSub ? `${selectedSub.subdomain}.${rootDomain}` : undefined
              }
              compact={previewDevice === "mobile"}
            />
          </div>
        </div>
      ) : (
        <div className="grid gap-3 xl:grid-cols-[240px_minmax(0,1fr)_320px]">
          {/* LEFT: Grouped Component Palette */}
          <aside className="flex max-h-[calc(100vh-12rem)] flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50">
            <div className="border-b border-zinc-800 px-3.5 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Components
              </p>
              <p className="text-[10px] text-zinc-500">
                Drag onto canvas or click to add
              </p>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-3">
              {PALETTE_GROUPS.map((grp) => (
                <div key={grp.group} className="space-y-1.5">
                  <p className="px-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    {grp.group}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 xl:grid-cols-1">
                    {grp.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.type}
                          type="button"
                          draggable
                          onDragStart={() =>
                            setDragPayload({ source: "palette", blockType: item.type })
                          }
                          onDragEnd={() => {
                            setDragPayload(null);
                            setDropIndex(null);
                          }}
                          onClick={() => addBlockAt(item.type)}
                          className="group flex cursor-grab items-center gap-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-2 text-left transition hover:border-cyan-500/40 hover:bg-zinc-900 active:cursor-grabbing"
                        >
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 text-zinc-400 transition group-hover:text-cyan-400">
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-zinc-200">
                              {item.label}
                            </p>
                            <p className="truncate text-[10px] text-zinc-500">
                              {item.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* CENTER: Live Drag-and-Drop Canvas */}
          <main className="flex max-h-[calc(100vh-12rem)] flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:18px_18px]">
            <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/70 px-4 py-2 text-[11px] text-zinc-400">
              <span className="font-mono">
                {selectedSub ? `${selectedSub.subdomain}.${rootDomain}` : "canvas.preview"}
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                {blocks.length} blocks · {template === "terminal" ? "mono" : fontFamily}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div
                className={`portfolio-theme-scope mx-auto w-full rounded-xl border p-4 shadow-2xl transition-all ${
                  portfolioTheme === "light"
                    ? "border-zinc-200 bg-white text-zinc-900"
                    : "border-zinc-800 bg-[#09090b] text-zinc-100"
                } ${
                  previewDevice === "mobile"
                    ? "max-w-[390px]"
                    : "max-w-4xl sm:p-6"
                } ${template === "terminal" ? "font-mono" : FONT_CLASS[fontFamily]}`}
              >
                {blocks.length === 0 ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropIndex(0);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleCanvasDrop(0);
                    }}
                    className={`flex min-h-[320px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
                      dropIndex === 0
                        ? "border-cyan-400 bg-cyan-500/10"
                        : "border-zinc-800 text-zinc-500"
                    }`}
                  >
                    <Layers className="mb-2 h-6 w-6 text-cyan-400/70" />
                    <p className="text-sm font-medium text-zinc-300">
                      Canvas is empty
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Drag any component from the left sidebar or click to add.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {blocks.map((block, idx) => {
                      const isSelected = selectedBlockId === block.id;
                      const showTopBar = dropIndex === idx;
                      return (
                        <div key={block.id}>
                          <div
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDropIndex(idx);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleCanvasDrop(idx);
                            }}
                            className={`transition-all ${
                              showTopBar ? "my-1.5 h-1 rounded-full bg-cyan-400" : "h-2"
                            }`}
                          />

                          <div
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDragPayload({ source: "canvas", blockId: block.id });
                            }}
                            onDragEnd={() => {
                              setDragPayload(null);
                              setDropIndex(null);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDropIndex(idx);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleCanvasDrop(idx);
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBlockId(block.id);
                            }}
                            className={`group relative cursor-pointer rounded-xl border p-1 transition ${
                              isSelected
                                ? "border-cyan-400 ring-1 ring-cyan-400/30"
                                : "border-transparent hover:border-zinc-700"
                            }`}
                          >
                            <div
                              className={`absolute -top-3 right-2 z-10 flex items-center gap-0.5 rounded-md border border-zinc-700 bg-zinc-900 px-1 py-0.5 text-[10px] shadow transition ${
                                isSelected
                                  ? "opacity-100"
                                  : "opacity-0 group-hover:opacity-100"
                              }`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="px-1.5 font-mono text-cyan-300">
                                {block.label}
                              </span>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveBlock(block.id, -1)}
                                title="Move up"
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === blocks.length - 1}
                                onClick={() => moveBlock(block.id, 1)}
                                title="Move down"
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicateBlock(block.id)}
                                title="Duplicate"
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                              >
                                <Copy className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeBlock(block.id)}
                                title="Delete"
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>

                            <div className="pointer-events-none">
                              <PortfolioBlockView
                                block={block}
                                content={content}
                                template={template}
                                themeMode={portfolioTheme}
                                subdomainLabel={
                                  selectedSub
                                    ? `${selectedSub.subdomain}.${rootDomain}`
                                    : undefined
                                }
                                compact={previewDevice === "mobile"}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropIndex(blocks.length);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleCanvasDrop(blocks.length);
                      }}
                      className={`mt-2 flex items-center justify-center rounded-xl border border-dashed py-4 text-[11px] transition ${
                        dropIndex === blocks.length
                          ? "border-cyan-400 bg-cyan-500/10 text-cyan-300"
                          : "border-zinc-800/80 text-zinc-600"
                      }`}
                    >
                      Drop component here to append
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>

          {/* RIGHT: Properties Inspector (Content / Style / Page) */}
          <aside className="flex max-h-[calc(100vh-12rem)] flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50">
            <div className="border-b border-zinc-800 px-3.5 py-2.5">
              <div className="flex items-center justify-between">
                <p className="truncate text-xs font-semibold text-zinc-100">
                  {inspectorTab === "page"
                    ? "Page & SEO"
                    : selectedBlock
                      ? selectedBlock.label
                      : "Inspector"}
                </p>
                {selectedBlock && inspectorTab !== "page" && (
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                    {selectedBlock.type}
                  </span>
                )}
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setInspectorTab("content")}
                  className={`rounded-md py-1 transition ${
                    inspectorTab === "content"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Content
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab("style")}
                  className={`rounded-md py-1 transition ${
                    inspectorTab === "style"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Style
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab("page")}
                  className={`rounded-md py-1 transition ${
                    inspectorTab === "page"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Page
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5">
              {inspectorTab === "content"
                ? renderContentInspector()
                : inspectorTab === "style"
                  ? renderStyleInspector()
                  : renderPageInspector()}
            </div>
          </aside>
        </div>
      )}

      {showClaimModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !claiming && setShowClaimModal(false)}
        >
          <form
            onSubmit={handleClaimAndPublish}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Claim your subdomain & publish
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  No Vercel or Netlify link needed — your built portfolio goes live directly on this address.
                </p>
              </div>
              <button
                type="button"
                disabled={claiming}
                onClick={() => setShowClaimModal(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Subdomain name
              </label>
              <div className="flex overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900 focus-within:border-cyan-500">
                <input
                  autoFocus
                  type="text"
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value.toLowerCase())}
                  placeholder="yourname"
                  className="w-full bg-transparent px-3 py-2 font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
                />
                <span className="flex items-center border-l border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-zinc-400">
                  .{rootDomain}
                </span>
              </div>
            </div>

            {claimError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {claimError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={claiming}
                onClick={() => setShowClaimModal(false)}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={claiming || !claimName.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-cyan-400 disabled:opacity-50"
              >
                {claiming ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                {claiming ? "Claiming…" : "Claim & Publish"}
              </button>
            </div>
          </form>
        </div>
      )}

      <style jsx global>{`
        .ff-input {
          width: 100%;
          border-radius: 0.5rem;
          border: 1px solid rgb(39 39 42);
          background-color: rgb(9 9 11);
          padding: 0.45rem 0.65rem;
          font-size: 0.75rem;
          color: rgb(244 244 245);
          outline: none;
        }
        .ff-input:focus {
          border-color: rgb(34 211 238 / 0.6);
        }
        .ff-dashed-btn {
          display: inline-flex;
          width: 100%;
          align-items: center;
          justify-content: center;
          gap: 0.375rem;
          border-radius: 0.5rem;
          border: 1px dashed rgb(63 63 70);
          padding: 0.45rem 0;
          font-size: 0.75rem;
          color: rgb(212 212 216);
          transition: all 150ms;
        }
        .ff-dashed-btn:hover {
          border-color: rgb(34 211 238 / 0.6);
          color: rgb(103 232 249);
        }
        html.light .ff-input {
          border-color: rgb(212 212 216);
          background-color: rgb(255 255 255);
          color: rgb(24 24 27);
        }
        html.light .ff-input:focus {
          border-color: rgb(8 145 178);
        }
        html.light .ff-dashed-btn {
          border-color: rgb(161 161 170);
          color: rgb(63 63 70);
        }
        html.light .ff-dashed-btn:hover {
          border-color: rgb(8 145 178);
          color: rgb(14 116 144);
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-zinc-400">{label}</span>
      {children}
    </label>
  );
}

function UploadControl({
  label,
  accept,
  uploading,
  currentUrl,
  onFile,
  onClear,
}: {
  label: string;
  accept: string;
  uploading: boolean;
  currentUrl: string;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-[11px] font-medium text-zinc-400">{label}</span>
      <div className="flex items-center gap-2">
        <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-300 transition hover:border-cyan-500/50 hover:text-cyan-300">
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          {uploading ? "Uploading…" : currentUrl ? "Replace file" : "Upload file"}
          <input
            type="file"
            accept={accept}
            disabled={uploading}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFile(file);
              e.target.value = "";
            }}
          />
        </label>
        {currentUrl && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-500 hover:border-red-500/40 hover:text-red-400"
            title="Remove file"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {currentUrl && (
        <p className="truncate font-mono text-[10px] text-emerald-400/90">
          {currentUrl}
        </p>
      )}
    </div>
  );
}
