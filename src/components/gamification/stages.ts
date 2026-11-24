// Stage presentation metadata: colour token classes per stage. Static strings so Tailwind sees them.
import { STAGES, type StageId } from "@/lib/types";

export interface StageTone {
  /** Solid fill for shapes (nodes, ring arcs). */
  fill: string;
  /** Text in the stage colour, AA on surface and paper. */
  ink: string;
  /** Tinted background. */
  soft: string;
  /** Border in the stage ink colour (keeps light fills above 3:1). */
  ring: string;
  /** Raw CSS colour for SVG strokes. */
  cssFill: string;
}

export const stageTone: Record<StageId, StageTone> = {
  empathy: {
    fill: "bg-stage-empathy",
    ink: "text-stage-empathy-ink",
    soft: "bg-stage-empathy-soft",
    ring: "border-stage-empathy-ink",
    cssFill: "var(--c-empathy)",
  },
  define: {
    fill: "bg-stage-define",
    ink: "text-stage-define-ink",
    soft: "bg-stage-define-soft",
    ring: "border-stage-define-ink",
    cssFill: "var(--c-define)",
  },
  "ideate-divergent": {
    fill: "bg-stage-diverge",
    ink: "text-stage-diverge-ink",
    soft: "bg-stage-diverge-soft",
    ring: "border-stage-diverge-ink",
    cssFill: "var(--c-diverge)",
  },
  "ideate-convergent": {
    fill: "bg-stage-converge",
    ink: "text-stage-converge-ink",
    soft: "bg-stage-converge-soft",
    ring: "border-stage-converge-ink",
    cssFill: "var(--c-converge)",
  },
  prototype: {
    fill: "bg-stage-prototype",
    ink: "text-stage-prototype-ink",
    soft: "bg-stage-prototype-soft",
    ring: "border-stage-prototype-ink",
    cssFill: "var(--c-prototype)",
  },
  test: {
    fill: "bg-stage-test",
    ink: "text-stage-test-ink",
    soft: "bg-stage-test-soft",
    ring: "border-stage-test-ink",
    cssFill: "var(--c-test)",
  },
};

export const stageIndex = (id: StageId): number => STAGES.indexOf(id);

/** Placeholder progress: share of completed stages, plus half a step for the current one. */
export function journeyPercent(stage: StageId, completed: readonly StageId[]): number {
  const done = new Set(completed).size;
  const currentBonus = completed.includes(stage) ? 0 : 0.5;
  return Math.min(100, Math.round(((done + currentBonus) / STAGES.length) * 100));
}
