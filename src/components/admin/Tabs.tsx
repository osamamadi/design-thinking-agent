"use client";

import { useId, useRef } from "react";
import { cx } from "@/components/ui/cx";

export interface TabItem<K extends string> {
  key: K;
  label: string;
  /** Small count beside the label. */
  count?: number;
}

export interface TabsProps<K extends string> {
  label: string;
  items: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  /** Renders the active panel. */
  children: React.ReactNode;
}

/**
 * WAI-ARIA tabs: arrow keys move along the reading direction (in RTL "next" is ArrowLeft),
 * Home/End jump. The strip scrolls inside itself if it ever outgrows a 375px screen.
 */
export function Tabs<K extends string>({ label, items, active, onChange, children }: TabsProps<K>) {
  const base = useId();
  const refs = useRef(new Map<K, HTMLButtonElement>());

  const onKeyDown = (e: React.KeyboardEvent) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const i = items.findIndex((t) => t.key === active);
    const step: Record<string, number> = {
      ArrowLeft: rtl ? 1 : -1,
      ArrowRight: rtl ? -1 : 1,
    };
    let next = -1;
    if (e.key in step) next = (i + step[e.key] + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const key = items[next].key;
    onChange(key);
    refs.current.get(key)?.focus();
  };

  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="scrollbar-thin -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"
      >
        {items.map((t) => {
          const selected = t.key === active;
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
              aria-selected={selected}
              aria-controls={`${base}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.key)}
              className={cx(
                "-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm transition-colors",
                selected
                  ? "border-primary font-semibold text-ink"
                  : "border-transparent text-muted hover:text-ink",
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cx(
                    "rounded-xs px-1.5 text-xs tabular-nums",
                    selected ? "bg-primary-soft text-primary-ink" : "bg-surface-2 text-muted",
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
        className="rounded-md outline-offset-4"
      >
        {children}
      </div>
    </div>
  );
}
