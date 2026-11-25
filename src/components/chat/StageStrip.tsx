"use client";

import { he } from "@/i18n/he";
import type { StageId } from "@/lib/types";
import { StageBackControl, type BackActions } from "@/components/gamification/StageBackControl";
import { stageTone } from "@/components/gamification/stages";
import { Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";

export interface StageStripProps {
  stage: StageId;
  loading?: boolean;
  /** Without actions (e.g. no conversation yet) the back control is hidden. */
  actions?: BackActions;
  /** Inline-end slot: the "our work" toggle in the chat. */
  end?: React.ReactNode;
}

/** One quiet line under the journey bar: where you are, a way back, and what was saved. */
export function StageStrip({ stage, loading, actions, end }: StageStripProps) {
  const tone = stageTone[stage];
  const t = he.stages[stage];
  return (
    <div
      role="group"
      aria-label={he.stage.stripLabel}
      className="relative mx-auto flex min-h-11 w-full max-w-measure flex-nowrap items-center gap-1"
    >
      {loading ? (
        <Skeleton className="h-4 w-28" />
      ) : (
        <>
          <span className="flex min-w-0 shrink items-center gap-2 pe-1 text-sm">
            <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", tone.fill)} />
            <span className={cx("truncate font-semibold", tone.ink)}>{t.label}</span>
            <bdi className="hidden shrink-0 text-xs text-faint sm:inline">{t.name}</bdi>
          </span>
          {actions && <StageBackControl stage={stage} actions={actions} />}
          <span className="ms-auto" />
          {end}
        </>
      )}
    </div>
  );
}
