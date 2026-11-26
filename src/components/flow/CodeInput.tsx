"use client";

import { forwardRef } from "react";
import { cx } from "@/components/ui/cx";
import { normalizeCode } from "./routes";

export interface CodeInputProps {
  id: string;
  length: number;
  value: string;
  onChange: (code: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
  /** md: the room code inside a list row. lg (default): a screen's main field. */
  size?: "md" | "lg";
}

/**
 * One field for a digit code (workshop 6, room 4): a pasted "482-913" or Arabic-Indic digits
 * become "482913" (no maxLength, so a pasted code with dashes is never cut before it is cleaned).
 * Numeric keypad on phones, always LTR. The ticks under it fill as digits arrive.
 */
export const CodeInput = forwardRef<HTMLInputElement, CodeInputProps>(function CodeInput(
  { id, length, value, onChange, invalid, disabled, describedBy, autoFocus, size = "lg" },
  ref,
) {
  return (
    <div className="flex flex-col gap-2">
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
        value={value}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={"•".repeat(length)}
        onChange={(e) => onChange(normalizeCode(e.target.value, length))}
        className={cx(
          "w-full rounded-md border-2 bg-paper text-center font-bold tabular-nums text-ink",
          size === "lg" ? "h-16 text-3xl" : "h-14 text-2xl",
          "tracking-[0.4em] [padding-inline-start:0.4em] placeholder:text-faint/60",
          "transition-colors focus:border-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20",
          "disabled:opacity-60",
          invalid ? "border-danger" : "border-line",
        )}
      />
      <span aria-hidden dir="ltr" className="flex justify-center gap-1.5">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cx(
              "h-1 w-5 rounded-full transition-colors",
              i < value.length ? "bg-primary" : "bg-line",
            )}
          />
        ))}
      </span>
    </div>
  );
});
