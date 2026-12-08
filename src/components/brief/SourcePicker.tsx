"use client";

import { useId } from "react";
import { he } from "@/i18n/he";
import { BRIEF_SOURCES, type BriefSource } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { AutoMark } from "./BriefFieldInput";

export interface SourcePickerProps {
  value: BriefSource;
  onChange: (value: BriefSource) => void;
  disabled?: boolean;
  /** The teammate's choice, when it differs from the user's edited one. */
  compare?: React.ReactNode;
  /** Filled in from a teammate's newer version (see BriefFieldInput). */
  updated?: boolean;
}

/** The four sources as one radio group: 2 x 2 on phones, one row from sm. Native radios (arrow keys). */
export function SourcePicker({ value, onChange, disabled, compare, updated }: SourcePickerProps) {
  const id = useId();
  const b = he.brief;
  return (
    <fieldset data-brief-field="source" className="flex flex-col gap-1.5" aria-describedby={`${id}-help`}>
      <legend className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-ink">
        {b.sourceLegend}
        {updated && <AutoMark />}
      </legend>
      <p id={`${id}-help`} className="text-sm text-muted">
        {b.sourceHelp}
      </p>
      <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {BRIEF_SOURCES.map((s) => (
          <label
            key={s}
            className={cx(
              "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-sm transition-colors",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-[2.5px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
              value === s
                ? "border-primary bg-primary-soft font-semibold text-primary-ink"
                : "border-line bg-surface text-ink hover:bg-surface-2",
              s === "none" && value !== s && "border-dashed",
              disabled && "pointer-events-none opacity-60",
            )}
          >
            <input
              type="radio"
              name={`${id}-source`}
              value={s}
              checked={value === s}
              disabled={disabled}
              onChange={() => onChange(s)}
              className="size-4 shrink-0 accent-[var(--c-primary)] focus-visible:outline-none"
            />
            {b.sources[s]}
          </label>
        ))}
      </div>
      {compare && <div className="mt-2">{compare}</div>}
    </fieldset>
  );
}
