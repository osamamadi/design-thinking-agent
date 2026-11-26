import {
  JOIN_CODE_LENGTH,
  normalizeCode as normalizeStoredCode,
  TEAM_CODE_LENGTH,
} from "@/lib/data/code-format";
import type { FlowStep } from "@/lib/types";

/** The student-flow screens, in order (docs/phase-3-contract.md, "Routes and UI"). */
export type FlowScreen = Exclude<FlowStep, "ready">;

export const FLOW_ORDER: readonly FlowScreen[] = ["consent", "workshop", "team"];

export const FLOW_PATH: Record<FlowScreen, string> = {
  consent: "/consent",
  workshop: "/join",
  team: "/team",
};

/** Where a student at `step` belongs; "ready" = the app home. */
export function pathForStep(step: FlowStep): string {
  return step === "ready" ? "/" : FLOW_PATH[step];
}

/**
 * For code inputs: the stored form of what was typed (see code-format.ts: spaces / dashes dropped,
 * Arabic-Indic and Persian digits -> ASCII), then digits only, cut to `length`.
 */
export function normalizeCode(raw: string, length: number): string {
  return normalizeStoredCode(raw)
    .replace(/[^0-9]/g, "")
    .slice(0, length);
}

export { JOIN_CODE_LENGTH, TEAM_CODE_LENGTH };
