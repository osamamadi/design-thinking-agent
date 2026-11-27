"use client";

import { useId, useRef } from "react";
import { cx } from "@/components/ui/cx";

export interface FolderTab<K extends string> {
  key: K;
  label: string;
  count?: number;
}

/**
 * Tabs that look like the tabs of paper folders: the active one is the same paper as the sheet
 * under it and joins it; the others sit back on the wall. WAI-ARIA keys: arrows follow the
 * reading direction (in RTL "next" is ArrowLeft), Home / End.
 */
export function FolderTabs<K extends string>(props: {
  label: string;
  items: FolderTab<K>[];
  active: K;
  onChange: (k: K) => void;
  children: React.ReactNode;
}) {
  const { label, items, active, onChange, children } = props;
  const base = useId();
  const refs = useRef(new Map<K, HTMLButtonElement>());

  const onKeyDown = (e: React.KeyboardEvent) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const i = items.findIndex((t) => t.key === active);
    const step: Record<string, number> = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 };
    let next = -1;
    if (e.key in step) next = (i + step[e.key] + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(items[next].key);
    refs.current.get(items[next].key)?.focus();
  };

  return (
    <div className="flex flex-col">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="scrollbar-thin relative z-10 -mb-px flex gap-1 overflow-x-auto sm:gap-1.5 sm:px-6"
      >
        {items.map((t) => {
          const on = t.key === active;
          return (
            <button
              key={t.key}
              ref={(el) => {
                if (el) refs.current.set(t.key, el);
                else refs.current.delete(t.key);
              }}
              type="button"
              role="tab"
              id={`${base}-${t.key}`}
              aria-selected={on}
              aria-controls={`${base}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.key)}
              className={cx(
                "inline-flex min-h-13 shrink-0 items-center gap-2 rounded-t-lg border border-b-0 px-3.5 text-base sm:px-5",
                on
                  ? "border-line bg-surface font-bold text-ink"
                  : "border-transparent bg-surface-2/70 text-muted hover:text-ink",
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cx(
                    "rounded-xs px-2 text-sm tabular-nums",
                    on ? "bg-primary-soft text-primary-ink" : "bg-surface text-muted",
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-${active}`}
        tabIndex={0}
        className="rounded-xl border border-line bg-surface shadow-3 outline-offset-4"
      >
        {children}
      </div>
    </div>
  );
}
