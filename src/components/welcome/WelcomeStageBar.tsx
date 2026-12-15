import { Check } from "lucide-react";
import { he } from "@/i18n/he";
import { welcome } from "@/i18n/welcome.he";
import { STAGES, type StageId } from "@/lib/types";
import { stageTone } from "@/components/gamification/stages";
import { cx } from "@/components/ui/cx";

type StepState = "done" | "current" | "later";

/**
 * Six steps in reading order (first at the inline start): done = filled with a check, current =
 * larger with a ring in its stage colour, later = dashed outline. Labels sit under each step.
 */
export function WelcomeStageBar({ stage, done }: { stage: StageId; done: readonly StageId[] }) {
  const stateOf = (s: StageId): StepState =>
    s === stage ? "current" : done.includes(s) ? "done" : "later";
  return (
    <ol aria-label={welcome.stagesLabel} className="relative flex items-start">
      {/* One quiet line through the node centres (row height h-10, centre at 20px). */}
      <span
        aria-hidden
        className="absolute inset-x-[8.333%] top-5 h-0.5 -translate-y-1/2 bg-line"
      />
      {STAGES.map((s) => (
        <Step key={s} id={s} state={stateOf(s)} />
      ))}
    </ol>
  );
}

function Step({ id, state }: { id: StageId; state: StepState }) {
  const tone = stageTone[id];
  const label = he.stages[id].label;
  const status =
    state === "done"
      ? he.gamification.completed
      : state === "current"
        ? he.gamification.current
        : he.gamification.upcoming;
  return (
    <li
      aria-current={state === "current" ? "step" : undefined}
      className="relative z-10 flex w-0 flex-1 flex-col items-center gap-1.5"
    >
      <span className="grid h-10 place-items-center">
        <span
          aria-hidden
          className={cx(
            "grid place-items-center rounded-full",
            state === "done" && cx("size-6 border-2 text-on-note", tone.fill, tone.ring),
            state === "current" && cx("size-10 border-[3px] shadow-1", tone.soft, tone.ring),
            state === "later" && "size-6 border-2 border-dashed border-line bg-surface",
          )}
        >
          {state === "done" && <Check strokeWidth={3} className="size-3.5" />}
          {state === "current" && <span className={cx("size-3.5 rounded-full", tone.fill)} />}
        </span>
      </span>
      <span
        className={cx(
          "max-w-full px-0.5 text-center text-xs leading-4 text-balance",
          state === "current" && cx(tone.ink, "font-semibold"),
          state === "done" && "text-muted",
          state === "later" && "text-faint",
        )}
      >
        {label}
        <span className="sr-only">, {status}</span>
      </span>
    </li>
  );
}
