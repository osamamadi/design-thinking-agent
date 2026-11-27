import { he } from "@/i18n/he";
import { STAGES, type StageId } from "@/lib/types";
import { stageTone } from "@/components/gamification/stages";
import { cx } from "@/components/ui/cx";

/**
 * The six stages as six tiny notes in a row: done + now in their own stage colour, the rest
 * empty slots. Reads like a strip of post-its on the wall. Decorative: callers say the stage in words.
 */
export function StageTicks({
  stage,
  size = "md",
  className,
}: {
  stage: StageId;
  size?: "sm" | "md";
  className?: string;
}) {
  const at = STAGES.indexOf(stage);
  return (
    <span aria-hidden className={cx("flex items-center gap-1", className)}>
      {STAGES.map((s, i) => (
        <span
          key={s}
          className={cx(
            "shrink-0 rounded-[2px]",
            size === "md" ? "h-3.5 w-5" : "h-2.5 w-3.5",
            i <= at ? stageTone[s].fill : "border border-dashed border-line",
            i === at && "ring-2 ring-offset-1 ring-offset-surface " + ringFor(s),
          )}
        />
      ))}
    </span>
  );
}

// Static strings so Tailwind sees them: the current note gets a ring in its ink colour.
const RINGS: Record<StageId, string> = {
  empathy: "ring-stage-empathy-ink",
  define: "ring-stage-define-ink",
  "ideate-divergent": "ring-stage-diverge-ink",
  "ideate-convergent": "ring-stage-converge-ink",
  prototype: "ring-stage-prototype-ink",
  test: "ring-stage-test-ink",
};
const ringFor = (s: StageId) => RINGS[s];

/**
 * ADMIN ONLY: stage label as a soft chip, dot + Hebrew label + the English stage name (lecturers
 * use both). Student screens show the Hebrew name only (see chat/StageJourney).
 */
export function StageChip({ stage, className }: { stage: StageId; className?: string }) {
  const tone = stageTone[stage];
  const t = he.stages[stage];
  return (
    <span
      className={cx(
        "inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-sm px-3 text-base font-semibold",
        tone.soft,
        tone.ink,
        className,
      )}
    >
      <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", tone.fill)} />
      {t.label}
      <bdi className="text-sm font-normal">{t.name}</bdi>
    </span>
  );
}
