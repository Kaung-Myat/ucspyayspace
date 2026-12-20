"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Award,
  Check,
  Code2,
  FolderGit2,
  GripVertical,
  Layers,
  Moon,
  Sun,
  User,
} from "lucide-react";

const ACCENTS = [
  { id: "cyan", dot: "bg-cyan-400", text: "text-cyan-400", border: "border-cyan-500/40", chip: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300" },
  { id: "emerald", dot: "bg-emerald-400", text: "text-emerald-400", border: "border-emerald-500/40", chip: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" },
  { id: "violet", dot: "bg-violet-400", text: "text-violet-400", border: "border-violet-500/40", chip: "border-violet-500/30 bg-violet-500/10 text-violet-300" },
  { id: "amber", dot: "bg-amber-400", text: "text-amber-400", border: "border-amber-500/40", chip: "border-amber-500/30 bg-amber-500/10 text-amber-300" },
  { id: "rose", dot: "bg-rose-400", text: "text-rose-400", border: "border-rose-500/40", chip: "border-rose-500/30 bg-rose-500/10 text-rose-300" },
] as const;

const PALETTE_ITEMS = [
  { label: "Hero / Profile", icon: User },
  { label: "Skills Grid", icon: Code2 },
  { label: "Projects Grid", icon: FolderGit2 },
  { label: "Certifications", icon: Award },
];

export function BuilderShowcase({ rootDomain }: { rootDomain: string }) {
  const [accentIdx, setAccentIdx] = useState(0);
  const [previewTheme, setPreviewTheme] = useState<"dark" | "light">("dark");
  const accent = ACCENTS[accentIdx];
  const isLight = previewTheme === "light";

  return (
    <section className="mt-20">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-cyan-400">
            <Layers className="h-3.5 w-3.5" />
            Built-in Portfolio Studio
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            No Vercel or Netlify link yet? Build it right here.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            Drag and drop ready-made portfolio blocks, upload your avatar, project covers, and PDF
            resume to Cloudflare R2, and publish directly to{" "}
            <code className="font-mono text-xs text-zinc-200">yourname.{rootDomain}</code>.
          </p>
        </div>

        <Link
          href="/dashboard/builder"
          className="inline-flex w-fit shrink-0 items-center gap-2 rounded-md bg-cyan-400 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-cyan-300"
        >
          Open Portfolio Builder
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Interactive Mini Studio Preview */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-zinc-800 bg-[#18181b]/50 shadow-2xl">
        {/* Mockup Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-[#09090b] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="ml-2 font-mono text-[11px] text-zinc-400">
              yourname.{rootDomain}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPreviewTheme("dark")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 transition ${
                  !isLight ? "bg-zinc-800 text-cyan-300" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Moon className="h-3 w-3" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme("light")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 transition ${
                  isLight ? "bg-zinc-800 text-amber-400" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Sun className="h-3 w-3" />
                Light
              </button>
            </div>

            <span className="hidden items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] text-emerald-400 sm:inline-flex">
              <Check className="h-3 w-3" />
              LIVE
            </span>
          </div>
        </div>

        {/* 3-Column Studio Body */}
        <div className="grid lg:grid-cols-[200px_minmax(0,1fr)_210px]">
          {/* Left Palette */}
          <div className="hidden space-y-2 border-r border-zinc-800 bg-[#09090b]/80 p-3 lg:block">
            <p className="px-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Components
            </p>
            {PALETTE_ITEMS.map(({ label, icon: Icon }) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/60 px-2.5 py-2 text-xs text-zinc-300"
              >
                <GripVertical className="h-3 w-3 text-zinc-600" />
                <Icon className={`h-3.5 w-3.5 ${accent.text}`} />
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>

          {/* Center Dotted Canvas */}
          <div className="bg-[radial-gradient(#27272a_1px,transparent_1px)] p-4 [background-size:16px_16px] sm:p-6">
            <div
              className={`mx-auto max-w-lg space-y-3 rounded-xl border p-4 shadow-xl transition-colors sm:p-5 ${
                isLight
                  ? "border-zinc-200 bg-white text-zinc-900"
                  : "border-zinc-800 bg-[#09090b] text-zinc-100"
              }`}
            >
              {/* Hero Block Mock */}
              <div className={`rounded-lg border p-3 ${accent.border}`}>
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-mono text-sm font-semibold ${accent.border} ${accent.text} ${
                      isLight ? "bg-zinc-100" : "bg-zinc-900"
                    }`}
                  >
                    U
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">UCSPyay Student</p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${accent.chip}`}
                      >
                        Open to work
                      </span>
                    </div>
                    <p className={`text-[11px] ${accent.text}`}>
                      Full-Stack & Mobile Developer
                    </p>
                  </div>
                </div>
              </div>

              {/* Skills Block Mock */}
              <div
                className={`rounded-lg border p-3 ${
                  isLight ? "border-zinc-200 bg-zinc-50" : "border-zinc-800/80 bg-zinc-900/50"
                }`}
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Skills
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {["Next.js", "Flutter", "TypeScript", "Cloudflare"].map((tag) => (
                    <span
                      key={tag}
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] ${accent.chip}`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Projects Block Mock */}
              <div className="grid gap-2 sm:grid-cols-2">
                {["Campus Portal", "Pyay Weather"].map((proj) => (
                  <div
                    key={proj}
                    className={`rounded-lg border p-2.5 ${
                      isLight ? "border-zinc-200 bg-zinc-50" : "border-zinc-800/80 bg-zinc-900/40"
                    }`}
                  >
                    <p className="text-xs font-medium">{proj}</p>
                    <p className={`mt-1 text-[10px] ${accent.text}`}>Live Demo ↗</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Style Inspector */}
          <div className="space-y-4 border-t border-zinc-800 bg-[#09090b]/80 p-4 lg:border-l lg:border-t-0">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Try Accent Color
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                {ACCENTS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Accent ${item.id}`}
                    onClick={() => setAccentIdx(idx)}
                    className={`h-5 w-5 rounded-full ${item.dot} transition ${
                      accentIdx === idx
                        ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-950"
                        : "opacity-55 hover:opacity-100"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-zinc-800/80 pt-3 text-[11px] text-zinc-400">
              <p className="flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-400" />
                Drag & drop block editor
              </p>
              <p className="flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-400" />
                R2 avatar, images & CV PDF
              </p>
              <p className="flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-400" />
                SEO & OpenGraph cover
              </p>
              <p className="flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-400" />
                Instant edge publish
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
