"use client";

import { useLayoutEffect, useRef } from "react";
import { Check } from "lucide-react";
import { he } from "@/i18n/he";
import { STAGES, type StageId } from "@/lib/types";
import { stageTone } from "@/components/gamification/stages";
import { cx } from "@/components/ui/cx";

/**
 * The six stages as a row of paper tabs, in reading order (right to left in RTL), Hebrew names
 * only. Done = check in the stage ink on its soft tint; now = solid stage outline, bold, number on
 * the stage fill; later = quiet dashed slot. Status is also said in words (sr-only), never by colour
 * alone. When the row is wider than the screen it scrolls sideways and the current stage is
 * scrolled into view on mount.
 */
export function StageJourney({ stage, className }: { stage: StageId; className?: string }) {
  const at = STAGES.indexOf(stage);
  const list = useRef<HTMLOListElement>(null);
  const current = useRef<HTMLLIElement>(null);

  // Scroll only the strip (never the page): centre the current tab inside the list, on mount and
  // whenever the strip changes width (rotating a phone, opening the work panel beside the chat).
  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const centre = () => {
      const el = current.current;
      if (!el || box.scrollWidth <= box.clientWidth) return;
      const b = box.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      box.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
    };
    centre();
    const ro = new ResizeObserver(centre);
    ro.observe(box);
    return () => ro.disconnect();
  }, [stage]);

  return (
    <nav aria-label={he.gamification.journeyLabel} className={cx("min-w-0", className)}>
      <ol
        ref={list}
        // `relative`: the sr-only status texts are absolutely positioned; without it they escape
        // the scroller (to the header's backdrop-filter box) and widen the whole page.
        className="rd-strip relative flex items-center gap-1 overflow-x-auto px-4 py-1 md:justify-between"
      >
        {STAGES.map((s, i) => {
          const state = i < at ? "done" : i === at ? "now" : "later";
          const tone = stageTone[s];
          const status =
            state === "done"
              ? he.gamification.completed
              : state === "now"
                ? he.gamification.current
                : he.gamification.upcoming;
          return (
            <li
              key={s}
              ref={state === "now" ? current : undefined}
              aria-current={state === "now" ? "step" : undefined}
              className="flex shrink-0 items-center gap-1"
            >
              {i > 0 && (
                <span
                  aria-hidden
                  className={cx(
                    "h-0.5 w-2.5 shrink-0 rounded-full",
                    i <= at ? "bg-ink/45" : "border-t-2 border-dashed border-line bg-transparent",
                  )}
                />
              )}
              <span
                className={cx(
                  "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-md ps-1.5 pe-2.5 text-sm",
                  state === "done" && cx(tone.soft, tone.ink, "font-medium"),
                  state === "now" &&
                    cx(tone.soft, tone.ring, "border-2 font-bold text-ink shadow-1"),
                  state === "later" && "border border-dashed border-line text-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cx(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums",
                    state === "done" && "bg-surface/70",
                    state === "now" && cx(tone.fill, tone.ring, "border text-on-note"),
                    state === "later" && "border border-line",
                  )}
                >
                  {state === "done" ? <Check strokeWidth={3} className="size-3.5" /> : i + 1}
                </span>
                {he.stages[s].label}
                <span className="sr-only">
                  {`, ${he.gamification.stepOf(i + 1, STAGES.length)}, ${status}`}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
