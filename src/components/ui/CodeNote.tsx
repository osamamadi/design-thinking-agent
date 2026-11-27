"use client";

import { CopyButton } from "./CopyButton";
import { cx } from "./cx";

export interface CodeNoteProps {
  /** A code (digits, LTR, tracked) or a room password (any script, as typed). */
  value: string;
  kind?: "code" | "secret";
  heading: string;
  copyLabels: { label: string; copied: string; failed: string };
  /** Line under the value. */
  caption?: string;
  size?: "md" | "lg";
  className?: string;
}

/**
 * A value on a taped post-it: the one tilted, playful object on the screens that show it
 * (a new workshop's join code, the password a student just chose). Selectable, with copy.
 */
export function CodeNote({
  value,
  kind = "code",
  heading,
  copyLabels,
  caption,
  size = "md",
  className,
}: CodeNoteProps) {
  const lg = size === "lg";
  return (
    <figure
      className={cx(
        "relative flex flex-col items-center gap-3 rounded-md bg-note text-center text-on-note shadow-note",
        "motion-safe:rotate-[-1.5deg]",
        lg ? "px-6 pb-6 pt-8" : "px-5 pb-5 pt-7",
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute -top-2.5 start-1/2 h-5 w-16 rotate-[-3deg] rounded-[2px] bg-surface/70 ltr:-translate-x-1/2 rtl:translate-x-1/2"
      />
      <figcaption className="text-sm font-medium text-on-note/80">{heading}</figcaption>
      {kind === "code" ? (
        <p
          dir="ltr"
          className={cx(
            "select-all font-bold tabular-nums leading-none tracking-[0.28em] [padding-inline-start:0.28em]",
            lg ? "text-5xl sm:text-6xl" : "text-4xl",
          )}
        >
          {value}
        </p>
      ) : (
        // A password keeps its own direction and spaces; long ones wrap anywhere.
        <p
          dir="auto"
          className={cx(
            "w-full select-all font-bold leading-tight whitespace-pre-wrap break-anywhere",
            value.length > 16 ? "text-xl" : lg ? "text-3xl sm:text-4xl" : "text-2xl",
          )}
        >
          <bdi>{value}</bdi>
        </p>
      )}
      <CopyButton
        tone="note"
        value={value}
        label={copyLabels.label}
        copiedLabel={copyLabels.copied}
        failedLabel={copyLabels.failed}
      />
      {caption && <p className="text-sm text-on-note/80 text-balance">{caption}</p>}
    </figure>
  );
}
