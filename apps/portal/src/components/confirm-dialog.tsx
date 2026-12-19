"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertTriangle, ShieldAlert, Trash2, X } from "lucide-react";

export type ConfirmVariant = "danger" | "warning" | "default";

export interface ConfirmOptions {
  title: string;
  description: string;
  /** Optional monospace pill highlighted above the description (e.g. hostname or keyword). */
  highlight?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm must be used within ConfirmDialogProvider");
  }
  return ctx;
}

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export function ConfirmDialogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const close = useCallback((result: boolean) => {
    const resolver = resolveRef.current;
    resolveRef.current = null;
    setPending(null);
    if (resolver) resolver(result);
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => {
    // If another dialog was somehow open, cancel it cleanly first.
    if (resolveRef.current) {
      resolveRef.current(false);
    }
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
      setPending({ options, resolve });
    });
  }, []);

  useEffect(() => {
    if (!pending) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 0);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [pending, close]);

  const variant: ConfirmVariant = pending?.options.variant ?? "danger";

  const iconStyles =
    variant === "danger"
      ? "border-red-500/30 bg-red-500/10 text-red-400"
      : variant === "warning"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
        : "border-cyan-500/30 bg-cyan-500/10 text-cyan-400";

  const confirmBtnStyles =
    variant === "danger"
      ? "bg-red-500 text-white hover:bg-red-400 focus-visible:ring-red-400/60"
      : variant === "warning"
        ? "bg-amber-400 text-zinc-950 hover:bg-amber-300 focus-visible:ring-amber-400/60"
        : "bg-cyan-400 text-zinc-950 hover:bg-cyan-300 focus-visible:ring-cyan-400/60";

  const highlightStyles =
    variant === "danger"
      ? "border-red-500/20 bg-red-500/5 text-red-300"
      : variant === "warning"
        ? "border-amber-500/20 bg-amber-500/5 text-amber-300"
        : "border-cyan-500/20 bg-cyan-500/5 text-cyan-300";

  const Icon =
    variant === "danger"
      ? Trash2
      : variant === "warning"
        ? ShieldAlert
        : AlertTriangle;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      {pending && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
            onClick={() => close(false)}
          />

          {/* Floating dialog */}
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-zinc-800 bg-[#18181b] shadow-2xl shadow-black/70 ring-1 ring-white/5">
            <div className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${iconStyles}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="confirm-dialog-title"
                      className="text-sm font-semibold text-zinc-100"
                    >
                      {pending.options.title}
                    </h2>
                    {pending.options.highlight && (
                      <p
                        className={`mt-2 inline-block max-w-full truncate rounded border px-2 py-0.5 font-mono text-xs ${highlightStyles}`}
                      >
                        {pending.options.highlight}
                      </p>
                    )}
                    <p
                      id="confirm-dialog-desc"
                      className="mt-2.5 text-xs leading-relaxed text-zinc-400"
                    >
                      {pending.options.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => close(false)}
                  aria-label="Close dialog"
                  className="shrink-0 rounded-md p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-zinc-800 bg-[#09090b]/60 px-6 py-3.5">
              <button
                ref={cancelBtnRef}
                type="button"
                onClick={() => close(false)}
                className="rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
              >
                {pending.options.cancelLabel ?? "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => close(true)}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 ${confirmBtnStyles}`}
              >
                {pending.options.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
