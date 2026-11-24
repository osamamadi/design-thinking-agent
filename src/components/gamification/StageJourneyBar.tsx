"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { he } from "@/i18n/he";
import { STAGES, type StageId } from "@/lib/types";
import { transition } from "@/components/motion";
import { Tooltip } from "@/components/ui/Tooltip";
import { Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { stageIndex, stageTone } from "./stages";

export interface StageJourneyBarProps {
  /** Current stage; null = journey not started yet (empty state: nothing highlighted). */
  stage: StageId | null;
  completed?: readonly StageId[];
  /** compact: nodes only (top bar). full: nodes + labels (home, dev page). */
  variant?: "compact" | "full";
  loading?: boolean;
  className?: string;
}

type NodeState = "done" | "current" | "upcoming";

/**
 * Six stages as a track that fills from the inline start (right in RTL) toward the current stage.
 * The track is width-animated from `start-0`, so it travels in reading direction without sign math.
 */
export function StageJourneyBar({
  stage,
  completed = [],
  variant = "compact",
  loading,
  className,
}: StageJourneyBarProps) {
  const full = variant === "full";
  if (loading) {
    return (
      <div
        role="status"
        aria-label={he.common.loading}
        className={cx("flex items-center gap-3", className)}
      >
        {STAGES.map((s) => (
          <Skeleton key={s} className={cx("rounded-full", full ? "size-9" : "size-6")} />
        ))}
      </div>
    );
  }

  const current = stage ? stageIndex(stage) : -1;
  const pct = current <= 0 ? 0 : (current / (STAGES.length - 1)) * 100;
  const stateOf = (s: StageId, i: number): NodeState =>
    completed.includes(s) ? "done" : i === current ? "current" : "upcoming";

  return (
    <nav aria-label={he.gamification.journeyLabel} className={cx("w-full", className)}>
      <ol className="relative flex items-start justify-between">
        {/* Track: base line plus animated fill, between the first and last node centres. */}
        <span
          aria-hidden
          className={cx(
            "absolute inset-x-0 mx-auto h-1 rounded-full bg-line",
            full ? "top-[16px] w-[calc(100%-36px)]" : "top-[12px] w-[calc(100%-24px)]",
          )}
        >
          <motion.span
            className="absolute inset-y-0 start-0 rounded-full bg-ink/70"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={transition.slow}
          />
        </span>
        {STAGES.map((s, i) => (
          <StageNode key={s} id={s} index={i} state={stateOf(s, i)} full={full} />
        ))}
      </ol>
    </nav>
  );
}

function StageNode({
  id,
  index,
  state,
  full,
}: {
  id: StageId;
  index: number;
  state: NodeState;
  full: boolean;
}) {
  const tone = stageTone[id];
  const t = he.stages[id];
  const statusText =
    state === "done"
      ? he.gamification.completed
      : state === "current"
        ? he.gamification.current
        : he.gamification.upcoming;
  return (
    <li className={cx("relative z-10 flex flex-col items-center gap-1.5", full && "w-0 flex-1")}>
      <Tooltip
        content={
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">
              {t.label} <bdi className="font-normal opacity-75">{t.name}</bdi>
            </span>
            <span className="opacity-85">{t.role}</span>
            <span className="opacity-70">
              {he.gamification.stepOf(index + 1, STAGES.length)}, {statusText}
            </span>
          </span>
        }
      >
        {(trigger) => (
          <span
            tabIndex={0}
            role="img"
            aria-label={`${t.label} (${t.name}), ${statusText}`}
            aria-current={state === "current" ? "step" : undefined}
            {...trigger}
            className={cx(
              "relative grid place-items-center rounded-full border-2 transition-colors",
              // 44px hit area around a smaller visual disc
              "before:absolute before:-inset-2.5 before:content-['']",
              full ? "size-9" : "size-6",
              state === "done" && cx(tone.fill, tone.ring, "text-on-note"),
              state === "current" && cx(tone.soft, tone.ring),
              state === "upcoming" && "border-line bg-surface",
            )}
          >
            {state === "done" && (
              <Check aria-hidden strokeWidth={3} className={full ? "size-4" : "size-3"} />
            )}
            {state === "current" && (
              <motion.span
                aria-hidden
                className={cx("rounded-full", tone.fill, full ? "size-3.5" : "size-2.5")}
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={transition.pop}
              />
            )}
          </span>
        )}
      </Tooltip>
      {full && (
        <span
          className={cx(
            "hidden max-w-full text-center text-xs leading-4 sm:block",
            state === "upcoming" ? "text-faint" : cx(tone.ink, "font-medium"),
          )}
        >
          {t.label}
        </span>
      )}
    </li>
  );
}
