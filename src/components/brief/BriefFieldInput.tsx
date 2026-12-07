"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import type { BriefField } from "@/lib/types";
import { cx } from "@/components/ui/cx";

export interface BriefFieldInputProps {
  field: BriefField;
  value: string;
  onChange: (value: string) => void;
  /** Characters pasted into this field (research signal, summed by the form). */
  onPaste: (text: string) => void;
  disabled?: boolean;
  /** The teammate's version beside this field (md+) or under it (phones). */
  compare?: React.ReactNode;
  /** Filled in from a teammate's newer version (only they changed it): marked until the next save. */
  updated?: boolean;
}

/** "Updated from the new version": the mark on a field the merge filled in. */
export function AutoMark({ id }: { id?: string }) {
  return (
    <span
      id={id}
      className="inline-flex items-center gap-1 rounded-xs bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-primary-ink"
    >
      <RefreshCw aria-hidden className="size-3 shrink-0" />
      {he.brief.autoMark}
    </span>
  );
}

const MAX_HEIGHT = 420;

/** One labelled field: label, short help, then an auto-growing textarea (dir="auto"). */
export function BriefFieldInput(props: BriefFieldInputProps) {
  const { field, value, onChange, onPaste, disabled, compare, updated } = props;
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const t = he.brief.fields[field];

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, MAX_HEIGHT)}px`;
  }, [value, compare]);

  const textarea = (
    <textarea
      ref={area}
      id={`${id}-input`}
      dir="auto"
      rows={3}
      value={value}
      disabled={disabled}
      aria-describedby={updated ? `${id}-help ${id}-auto` : `${id}-help`}
      onChange={(e) => onChange(e.target.value)}
      onPaste={(e) => onPaste(e.clipboardData.getData("text"))}
      className={cx(
        "scrollbar-thin block min-h-24 w-full resize-none rounded-sm border border-line bg-surface px-3 py-2.5 text-start text-base text-ink",
        "placeholder:text-faint focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25",
        "disabled:opacity-60",
        updated && "border-primary/60",
      )}
    />
  );

  return (
    <div data-brief-field={field} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <label htmlFor={`${id}-input`} className="text-base font-semibold text-ink">
          {t.label}
        </label>
        {updated && <AutoMark id={`${id}-auto`} />}
      </div>
      <p id={`${id}-help`} className="text-sm text-muted">
        {t.help}
      </p>
      {/* Same tree with or without the comparison, so the textarea never remounts (focus stays). */}
      <div className={cx("mt-1 grid gap-3", compare ? "md:grid-cols-2" : undefined)}>
        <div className="flex min-w-0 flex-col gap-1.5">
          {compare && (
            <p aria-hidden className="text-xs font-semibold text-muted">
              {he.brief.yours}
            </p>
          )}
          {textarea}
        </div>
        {compare}
      </div>
    </div>
  );
}
