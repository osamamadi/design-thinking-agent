"use client";

import { he } from "@/i18n/he";
import type { StageHistoryEntry, StageId } from "@/lib/types";
import { stageTone } from "@/components/gamification/stages";
import { cx } from "@/components/ui/cx";
import { fullDate } from "./time";

export interface StageHistoryProps {
  history: StageHistoryEntry[];
  current: StageId;
}

/**
 * A vertical thread down the inline start: the starting stage, every move (forward or back)
 * with who started it and how long the team talked there, and "now" at the bottom.
 */
export function StageHistory({ history, current }: StageHistoryProps) {
  const start = history[0]?.from ?? current;
  return (
    <div className="flex flex-col gap-4">
      {history.length === 0 && <p className="text-sm text-muted">{he.admin.stagesEmpty}</p>}
      <ol className="relative flex flex-col gap-0">
        <Node stage={start} title={he.admin.stageStart(he.stages[start].label)} first />
        {history.map((h, i) => (
          <Node
            key={`${h.at}-${i}`}
            stage={h.to}
            title={he.admin.transitionLabel(he.stages[h.from].label, he.stages[h.to].label)}
          >
            <p className="text-sm text-muted">
              {he.admin.initiatedBy[h.initiatedBy]}, {he.admin.messagesInStage(h.messagesInStage)}
            </p>
            <time dateTime={new Date(h.at).toISOString()} className="text-xs text-faint">
              {fullDate(h.at)}
            </time>
          </Node>
        ))}
        <Node stage={current} title={he.stages[current].label} now last />
      </ol>
    </div>
  );
}

function Node({
  stage,
  title,
  first,
  last,
  now,
  children,
}: {
  stage: StageId;
  title: string;
  first?: boolean;
  last?: boolean;
  now?: boolean;
  children?: React.ReactNode;
}) {
  const tone = stageTone[stage];
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && (
        <span aria-hidden className="absolute start-[0.6875rem] top-6 bottom-0 w-0.5 bg-line" />
      )}
      <span
        aria-hidden
        className={cx(
          "relative z-10 mt-1 grid size-6 shrink-0 place-items-center rounded-full border-2",
          tone.ring,
          now ? tone.fill : first ? "bg-surface" : tone.soft,
        )}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="flex flex-wrap items-center gap-2">
          <span className={cx("font-semibold", tone.ink)}>{title}</span>
          {now && (
            <span className="rounded-xs bg-primary-soft px-1.5 text-xs font-medium text-primary-ink">
              {he.admin.stageNowMark}
            </span>
          )}
        </p>
        {children}
      </div>
    </li>
  );
}
