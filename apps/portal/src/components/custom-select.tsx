"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface CustomSelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly (string | CustomSelectOption)[];
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  ariaLabel?: string;
  align?: "left" | "right";
}

function normalizeOption(opt: string | CustomSelectOption): CustomSelectOption {
  return typeof opt === "string" ? { value: opt, label: opt } : opt;
}

export function CustomSelect({
  value,
  onChange,
  options,
  disabled = false,
  placeholder = "Select an option",
  className = "",
  buttonClassName = "",
  ariaLabel,
  align = "left",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const normalized = options.map(normalizeOption);
  const selectedIndex = normalized.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? normalized[selectedIndex] : null;

  useEffect(() => {
    if (!open) return;
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    function onPointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < normalized.length - 1 ? prev + 1 : 0,
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : normalized.length - 1,
        );
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setHighlightedIndex((idx) => {
          const item = normalized[idx];
          if (item) {
            onChange(item.value);
            setOpen(false);
          }
          return idx;
        });
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, selectedIndex, normalized.length, onChange]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-md border bg-[#09090b] px-3 py-2 text-left text-sm text-zinc-100 transition focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          open
            ? "border-cyan-500/60 ring-1 ring-cyan-500/30"
            : "border-zinc-800 hover:border-zinc-700"
        } ${buttonClassName}`}
      >
        <span className={selected ? "truncate" : "truncate text-zinc-500"}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
            open ? "rotate-180 text-cyan-400" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className={`absolute z-40 mt-1.5 max-h-60 min-w-full overflow-y-auto rounded-lg border border-zinc-800 bg-[#18181b] p-1 shadow-2xl shadow-black/70 ring-1 ring-white/5 ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {normalized.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-xs transition ${
                  isSelected
                    ? "bg-cyan-500/10 text-cyan-300"
                    : isHighlighted
                      ? "bg-zinc-800/80 text-zinc-100"
                      : "text-zinc-300 hover:bg-zinc-800/60"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{opt.label}</p>
                  {opt.hint && (
                    <p className="truncate text-[10px] text-zinc-500">
                      {opt.hint}
                    </p>
                  )}
                </div>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
