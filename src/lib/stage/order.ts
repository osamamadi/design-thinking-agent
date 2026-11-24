// Stage order helpers (pure). The order is `STAGES` in src/lib/types.ts.
import { STAGES, type StageId } from "@/lib/types";

export function isStageId(value: unknown): value is StageId {
  return typeof value === "string" && (STAGES as readonly string[]).includes(value);
}

export function stageIndex(stage: StageId): number {
  return STAGES.indexOf(stage);
}

/** The stage after `stage`, or null at the last stage. */
export function nextStage(stage: StageId): StageId | null {
  return STAGES[stageIndex(stage) + 1] ?? null;
}

/** True when `a` comes strictly before `b`. */
export function isEarlier(a: StageId, b: StageId): boolean {
  return stageIndex(a) < stageIndex(b);
}

/** Prompt file name for a stage: hyphens become underscores (`ideate-divergent` -> `ideate_divergent`). */
export function stageFileName(stage: StageId): string {
  return `${stage.replaceAll("-", "_")}.md`;
}
