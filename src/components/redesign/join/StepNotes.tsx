import { Check } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";

type FlowScreen = "consent" | "workshop" | "team";
const ORDER: FlowScreen[] = ["consent", "workshop", "team"];

/**
 * Consent -> workshop -> team, as three small notes in a row (a real sequence, so numbered).
 * Done = ink note with a tick, now = yellow post-it, later = an empty dashed slot.
 */
export function StepNotes({ current }: { current: FlowScreen }) {
  const at = ORDER.indexOf(current);
  return (
    <ol
      aria-label={he.flow.trailLabel}
      className="relative z-10 inline-flex items-center gap-3 rounded-full border border-line bg-surface/90 py-1.5 pe-4 ps-2 shadow-1 backdrop-blur"
    >
      {ORDER.map((s, i) => {
        const state = i < at ? "done" : i === at ? "current" : "upcoming";
        return (
          <li
            key={s}
            aria-current={state === "current" ? "step" : undefined}
            className="flex items-center gap-2"
          >
            <span
              aria-hidden
              className={cx(
                "grid size-8 shrink-0 place-items-center rounded-[4px] text-sm font-bold",
                state === "done" && "bg-ink text-paper",
                state === "current" && "rd-note rd-tilt-a",
                state === "upcoming" && "border-2 border-dashed border-line text-faint",
              )}
            >
              {state === "done" ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <span
              className={cx(
                "text-sm",
                state === "current" ? "font-semibold text-ink" : "text-muted",
              )}
            >
              <span className="sr-only">
                {he.flow.stepState(he.flow.steps[s], i + 1, ORDER.length, he.flow[state])}
              </span>
              <span aria-hidden>{he.flow.steps[s]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
