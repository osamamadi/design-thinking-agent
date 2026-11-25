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
}

/**
 * One text field for a short code: upper-cased as you type, and a pasted "abc-12 3" becomes
 * "ABC123" (no maxLength, so a pasted code with dashes is never cut before it is cleaned).
 * The ticks under it fill as characters arrive.
 */
export const CodeInput = forwardRef<HTMLInputElement, CodeInputProps>(function CodeInput(
  { id, length, value, onChange, invalid, disabled, describedBy, autoFocus },
  ref,
) {
  return (
    <div className="flex flex-col gap-2">
      <input
        ref={ref}
        id={id}
        dir="ltr"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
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
          "h-16 w-full rounded-md border-2 bg-paper text-center text-3xl font-bold tabular-nums text-ink",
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
