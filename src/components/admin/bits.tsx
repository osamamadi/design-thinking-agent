"use client";

import { Lock, LockOpen } from "lucide-react";
import { he } from "@/i18n/he";
import { STAGES, type StageId, type WorkshopStatus } from "@/lib/types";
import { stageIndex, stageTone } from "@/components/gamification/stages";
import { CopyButton } from "@/components/ui/CopyButton";
import { cx } from "@/components/ui/cx";
import { ago, fullDate, useNow } from "./time";

/** Open = a green "door open" dot; closed = quiet, no colour. Text always says which. */
export function StatusBadge({ status, short }: { status: WorkshopStatus; short?: boolean }) {
  const open = status === "open";
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-xs px-2 py-0.5 text-xs font-medium",
        open ? "bg-stage-converge-soft text-stage-converge-ink" : "bg-surface-2 text-muted",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "size-2 rounded-full",
          open ? "bg-stage-converge" : "border-[1.5px] border-current bg-transparent",
        )}
      />
      {short ? he.admin.statusShort[status] : he.admin.status[status]}
    </span>
  );
}

/**
 * The stage as the lecturer scans it down a column: label in the stage ink, plus a six-tick
 * journey where every tick up to the current stage carries its own stage colour.
 */
export function StageTag({ stage, compact }: { stage: StageId; compact?: boolean }) {
  const at = stageIndex(stage);
  const t = he.stages[stage];
  return (
    <span className="inline-flex min-w-0 flex-col gap-1.5">
      <span className="flex min-w-0 items-center gap-2 text-sm">
        <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", stageTone[stage].fill)} />
        <span className={cx("truncate font-semibold", stageTone[stage].ink)}>
          <span className="sr-only">{he.admin.stageOf(t.label, at + 1, STAGES.length)}</span>
          <span aria-hidden>{t.label}</span>
        </span>
      </span>
      {!compact && (
        <span aria-hidden className="flex h-2.5 items-center gap-0.5">
          {STAGES.map((id, i) => (
            <span
              key={id}
              className={cx(
                "w-3.5 rounded-full",
                i === at ? "h-2.5" : "h-1.5",
                i <= at ? stageTone[id].fill : "bg-line",
              )}
            />
          ))}
        </span>
      )}
    </span>
  );
}

/** A workshop join code set in tracked LTR type with a copy button beside it. */
export function CodeWithCopy({ code, size = "md" }: { code: string; size?: "md" | "lg" }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span
        dir="ltr"
        className={cx(
          "select-all font-bold tabular-nums tracking-[0.2em] text-ink",
          size === "lg" ? "text-2xl" : "text-base",
        )}
      >
        {code}
      </span>
      <CopyButton
        value={code}
        label={he.admin.copyCode}
        copiedLabel={he.admin.copied}
        failedLabel={he.admin.copyFailed}
      />
    </span>
  );
}

/**
 * Whether a room has a password (never the password: only a hash exists). "Not set" is a signal
 * (a migrated room nobody can join yet), so it gets the define ink and an open lock.
 */
export function PasswordStatus({ set }: { set: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 text-sm",
        set ? "text-muted" : "font-semibold text-stage-define-ink",
      )}
    >
      {set ? (
        <Lock aria-hidden className="size-4 shrink-0" />
      ) : (
        <LockOpen aria-hidden className="size-4 shrink-0" />
      )}
      {set ? he.admin.passwordStatus.set : he.admin.passwordStatus.unset}
    </span>
  );
}

/** "לפני 5 דקות" with the absolute date in a tooltip. The clock starts after mount. */
export function Ago({ ms, className }: { ms: number; className?: string }) {
  const now = useNow();
  return (
    <time dateTime={new Date(ms).toISOString()} title={fullDate(ms)} className={className}>
      {now ? ago(ms, now) : fullDate(ms)}
    </time>
  );
}
