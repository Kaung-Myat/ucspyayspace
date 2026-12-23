"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  X,
  XCircle,
} from "lucide-react";

export type RecipientStatus =
  | "checking"
  | "invalid_format"
  | "available"
  | "not_found"
  | "suspended"
  | "valid_domain"
  | "invalid_domain"
  | "unknown";

export interface RecipientItem {
  email: string;
  status: RecipientStatus;
  label: string;
}

export function isRecipientBlocked(status: RecipientStatus): boolean {
  return (
    status === "not_found" ||
    status === "suspended" ||
    status === "invalid_domain" ||
    status === "invalid_format"
  );
}

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function MailRecipientInput({
  recipients,
  onChange,
  history,
  maxRecipients = 10,
}: {
  recipients: RecipientItem[];
  onChange: (next: RecipientItem[]) => void;
  history: string[];
  maxRecipients?: number;
}) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const latestRecipientsRef = useRef(recipients);
  latestRecipientsRef.current = recipients;

  // Close history dropdown on outside click
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const suggestions = useMemo(() => {
    const q = input.trim().toLowerCase();
    const chosen = new Set(recipients.map((r) => r.email));
    return history
      .filter((addr) => !chosen.has(addr))
      .filter((addr) => !q || addr.toLowerCase().includes(q))
      .slice(0, 8);
  }, [history, input, recipients]);

  async function verifyEmail(email: string) {
    try {
      const res = await fetch(
        `/api/mail/check-recipient?email=${encodeURIComponent(email)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        status?: RecipientStatus;
        label?: string;
      };
      onChange(
        latestRecipientsRef.current.map((item) =>
          item.email === email
            ? {
                ...item,
                status: data.status ?? "unknown",
                label: data.label ?? "",
              }
            : item,
        ),
      );
    } catch {
      onChange(
        latestRecipientsRef.current.map((item) =>
          item.email === email
            ? { ...item, status: "unknown", label: "Could not verify" }
            : item,
        ),
      );
    }
  }

  function addEmails(rawText: string) {
    const parts = rawText
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (parts.length === 0) return;

    const existing = new Set(latestRecipientsRef.current.map((r) => r.email));
    const added: RecipientItem[] = [];

    for (const email of parts) {
      if (existing.has(email)) continue;
      if (latestRecipientsRef.current.length + added.length >= maxRecipients) {
        break;
      }
      existing.add(email);

      if (!BASIC_EMAIL_RE.test(email)) {
        added.push({
          email,
          status: "invalid_format",
          label: "Invalid email format",
        });
      } else {
        added.push({
          email,
          status: "checking",
          label: "Checking...",
        });
      }
    }

    if (added.length > 0) {
      const next = [...latestRecipientsRef.current, ...added];
      latestRecipientsRef.current = next;
      onChange(next);
      for (const item of added) {
        if (item.status === "checking") {
          void verifyEmail(item.email);
        }
      }
    }

    setInput("");
  }

  function removeEmail(email: string) {
    const next = recipients.filter((r) => r.email !== email);
    onChange(next);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === "," || e.key === ";" || e.key === "Tab") {
      if (input.trim()) {
        e.preventDefault();
        addEmails(input);
      } else if (e.key === "Enter") {
        e.preventDefault();
      }
    } else if (
      e.key === "Backspace" &&
      !input &&
      recipients.length > 0
    ) {
      removeEmail(recipients[recipients.length - 1].email);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (/[\s,;]/.test(text)) {
      e.preventDefault();
      addEmails(text);
    }
  }

  const invalidMessages = recipients.filter((r) =>
    isRecipientBlocked(r.status),
  );

  return (
    <div ref={containerRef} className="relative">
      <div
        onClick={() => inputRef.current?.focus()}
        className={`flex min-h-[38px] cursor-text flex-wrap items-center gap-1.5 rounded-lg border bg-zinc-900 px-2.5 py-1.5 transition ${
          invalidMessages.length > 0
            ? "border-rose-500/50 focus-within:border-rose-400"
            : "border-zinc-800 focus-within:border-cyan-500/60"
        }`}
      >
        {recipients.map((item) => {
          const ok =
            item.status === "available" || item.status === "valid_domain";
          const bad = isRecipientBlocked(item.status);
          return (
            <span
              key={item.email}
              title={item.label}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                ok
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : bad
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                    : item.status === "checking"
                      ? "border-zinc-700 bg-zinc-800 text-zinc-300"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-200"
              }`}
            >
              {item.status === "checking" ? (
                <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />
              ) : ok ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
              ) : bad ? (
                <XCircle className="h-3 w-3 text-rose-400" />
              ) : (
                <AlertCircle className="h-3 w-3 text-amber-300" />
              )}
              <span className="max-w-[200px] truncate">{item.email}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeEmail(item.email);
                }}
                className="ml-0.5 text-zinc-400 transition hover:text-white"
                aria-label={`Remove ${item.email}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}

        {recipients.length < maxRecipients && (
          <input
            ref={inputRef}
            type="text"
            value={input}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setInput(e.target.value);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onBlur={() => {
              // Convert valid typed text on blur only after dropdown clicks register
              const trimmed = input.trim();
              if (trimmed && BASIC_EMAIL_RE.test(trimmed)) {
                setTimeout(() => {
                  addEmails(trimmed);
                }, 150);
              }
            }}
            placeholder={
              recipients.length === 0
                ? "Type email & press Enter (or pick from history)"
                : "Add another recipient..."
            }
            className="min-w-[160px] flex-1 bg-transparent py-0.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
        )}
      </div>

      {/* History dropdown */}
      {open && suggestions.length > 0 && recipients.length < maxRecipients && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-zinc-800 bg-[#18181b] py-1 shadow-xl">
          <p className="px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Recent Recipients
          </p>
          {suggestions.map((email) => (
            <button
              key={email}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                addEmails(email);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-mono text-xs text-zinc-200 transition hover:bg-zinc-800 hover:text-cyan-300"
            >
              <Clock className="h-3 w-3 shrink-0 text-zinc-500" />
              <span className="truncate">{email}</span>
            </button>
          ))}
        </div>
      )}

      {/* Inline error / hint line */}
      <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
        {invalidMessages.length > 0 ? (
          <span className="text-rose-400">
            {invalidMessages[0].email}: {invalidMessages[0].label}
          </span>
        ) : (
          <span className="text-zinc-500">
            Press Enter or comma to add multiple recipients
          </span>
        )}
        <span className="shrink-0 font-mono text-zinc-500">
          {recipients.length}/{maxRecipients}
        </span>
      </div>
    </div>
  );
}
