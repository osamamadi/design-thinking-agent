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

/** Upper-case, drop spaces/dashes/dots and anything outside A-Z/0-9, cut to `length`. */
export function normalizeCode(raw: string, length: number): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, length);
}

export const JOIN_CODE_LENGTH = 6;
export const TEAM_CODE_LENGTH = 5;
