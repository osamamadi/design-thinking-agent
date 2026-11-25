"use client";

import { he } from "@/i18n/he";
import { CopyButton } from "@/components/ui/CopyButton";
import { cx } from "@/components/ui/cx";

export interface TeamCodeNoteProps {
  /** null while the team doc has not arrived yet. */
  code: string | null;
  /** lg: the reveal right after creating a team. md: home sidebar note. */
  size?: "md" | "lg";
  /** Line under the code (e.g. "there is room for more members"). */
  caption?: string;
  /** Note heading and copy labels; defaults to the team code (admin reuses it for join codes). */
  heading?: string;
  copyLabels?: { label: string; copied: string; failed: string };
  className?: string;
}

/**
 * The team code on a taped post-it: the one tilted, playful object on the screens that show it.
 * The code is LTR, spaced, and selectable; the copy button sits on the note.
 */
export function TeamCodeNote({
  code,
  size = "md",
  caption,
  heading = he.team.codeCaption,
  copyLabels = { label: he.team.copy, copied: he.team.copied, failed: he.team.copyFailed },
  className,
}: TeamCodeNoteProps) {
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
      {code ? (
        <p
          dir="ltr"
          className={cx(
            "select-all font-bold tabular-nums leading-none tracking-[0.28em] [padding-inline-start:0.28em]",
            lg ? "text-5xl sm:text-6xl" : "text-4xl",
          )}
        >
          {code}
        </p>
      ) : (
        <span role="status" className="flex flex-col items-center gap-2">
          <span
            aria-hidden
            className={cx(
              "block animate-pulse rounded-sm bg-on-note/15",
              lg ? "h-14 w-56" : "h-10 w-44",
            )}
          />
          <span className="text-xs">{he.team.preparingCode}</span>
        </span>
      )}
      {code && (
        <CopyButton
          tone="note"
          value={code}
          label={copyLabels.label}
          copiedLabel={copyLabels.copied}
          failedLabel={copyLabels.failed}
        />
      )}
      {caption && <p className="text-sm text-on-note/80 text-balance">{caption}</p>}
    </figure>
  );
}
