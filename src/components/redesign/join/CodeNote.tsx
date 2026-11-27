"use client";

import { forwardRef } from "react";
import { cx } from "@/components/ui/cx";

export interface CodeNoteProps {
  id: string;
  label: string;
  length: number;
  value: string;
  onChange: (raw: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
}

/**
 * The code is written on a big taped post-it: the playful object of the join screen.
 * One LTR field (paste-friendly), digits grouped 3+3 by spacing, numeric keypad on phones.
 * TODO(developer): Phase B keeps CodeInput's normalizeCode (Arabic-Indic digits, dashes) here.
 */
/** "911670" -> "911 670" (display only; the parent keeps digits). */
const group = (s: string, length: number) => {
  const half = Math.ceil(length / 2);
  return s.length > half ? `${s.slice(0, half)} ${s.slice(half)}` : s;
};

export const CodeNote = forwardRef<HTMLInputElement, CodeNoteProps>(function CodeNote(
  { id, label, length, value, onChange, invalid, disabled, describedBy, autoFocus },
  ref,
) {
  return (
    <div
      className={cx(
        "rd-note rd-tape rd-tilt-a mx-auto flex w-full max-w-sm flex-col gap-3 px-5 pb-6 pt-7",
        "focus-within:outline-[3px] focus-within:outline-offset-4 focus-within:outline-primary",
        invalid && "outline-[3px] outline-offset-4 outline-danger",
      )}
    >
      <label htmlFor={id} className="text-center text-base font-semibold">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        dir="ltr"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        autoFocus={autoFocus}
        disabled={disabled}
        value={group(value, length)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={group("•".repeat(length), length)}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          "h-16 w-full bg-transparent text-center text-[2.25rem] font-bold tabular-nums text-on-note sm:text-5xl",
          "tracking-[0.2em] [padding-inline-start:0.2em] placeholder:text-on-note/35",
          "focus:outline-none disabled:opacity-60",
        )}
      />
      {/* Marker underline: one stroke per digit, inked as they arrive. */}
      <span aria-hidden dir="ltr" className="flex justify-center gap-2">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cx(
              "h-1 w-6 rounded-full",
              i === Math.ceil(length / 2) && "ms-3",
              i < value.length ? "bg-on-note" : "bg-on-note/20",
            )}
          />
        ))}
      </span>
    </div>
  );
});
