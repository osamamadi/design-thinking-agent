import { ChevronLeft, Undo2 } from "lucide-react";
import { end } from "@/i18n/end.he";
import { he } from "@/i18n/he";
import type { StageHistoryEntry, StageId } from "@/lib/types";
import { stageTone } from "@/components/gamification/stages";
import { stagePath } from "@/components/artifacts/logic";
import { cx } from "@/components/ui/cx";

/**
 * The route the team really took, from its stage history: one small tab per stop, in the stage's
 * colour, moves back marked with a return arrow. The last stop is where the team finished.
 */
export function StagePath({ history, current }: { history: StageHistoryEntry[]; current: StageId }) {
  const steps = stagePath(history, current);
  return (
    <ol aria-label={end.pathTitle} className="flex flex-wrap items-center gap-x-1 gap-y-2">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const tone = stageTone[step.stage];
        const label = he.stages[step.stage].label;
        return (
          // The arrow belongs to the stop it leads to, so a wrapped line never starts with a lone arrow.
          <li key={i} aria-current={last ? "step" : undefined} className="inline-flex items-center gap-1">
            {i > 0 && <ChevronLeft aria-hidden className="size-4 text-faint ltr:-scale-x-100" />}
            <span
              className={cx(
                "inline-flex min-h-8 items-center gap-1.5 rounded-sm border px-2 py-1 text-sm",
                last
                  ? cx("border-2 font-semibold text-ink", tone.ring, tone.soft)
                  : "border-line bg-surface text-ink",
              )}
            >
              <span className="sr-only">{end.pathStep(i + 1, steps.length, label, step.back)}</span>
              {step.back && <Undo2 aria-hidden className="size-3.5 text-muted rtl:-scale-x-100" />}
              <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", tone.fill)} />
              <span aria-hidden>{label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
