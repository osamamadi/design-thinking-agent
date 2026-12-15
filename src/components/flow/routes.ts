import { JOIN_CODE_LENGTH, normalizeCode as normalizeStoredCode } from "@/lib/data/code-format";
import {
  MAX_PASSWORD_CHARS,
  MIN_PASSWORD_CHARS,
  normalizePassword,
  validatePassword,
} from "@/lib/data/password-format";
import type { FlowStep } from "@/lib/types";

/** The student-flow screens, in order (docs/phase-3-contract.md, "Routes and UI"). */
export type FlowScreen = Exclude<FlowStep, "ready">;

// DISABLED (docs/DISABLED-FEATURES.md): "workshop" (/join) left the trail; to bring it back,
// restore ["consent", "workshop", "team"].
export const FLOW_ORDER: readonly FlowScreen[] = ["consent", "team"];

export const FLOW_PATH: Record<FlowScreen, string> = {
  consent: "/consent",
  workshop: "/join", // unreachable: flowStep never returns "workshop", /join redirects to /
  team: "/team",
  end: "/end",
};

/** Where a student at `step` belongs; "ready" = the team chat (students never see the home page). */
export function pathForStep(step: FlowStep): string {
  return step === "ready" ? "/chat" : FLOW_PATH[step];
}

/**
 * For the workshop-code input: the stored form of what was typed (see code-format.ts: spaces /
 * dashes dropped, Arabic-Indic and Persian digits -> ASCII), then digits only, cut to `length`.
 */
export function normalizeCode(raw: string, length: number): string {
  return normalizeStoredCode(raw)
    .replace(/[^0-9]/g, "")
    .slice(0, length);
}

export type PasswordProblem = "too_short" | "too_long";

/**
 * Inline validation for a room-password field, with the server's rules (trim + NFC, then 4..64
 * characters counted as code points, so a Hebrew letter or an emoji is one). null = OK to send.
 * An empty field is "too_short": the caller decides whether to show it before the first submit.
 */
export function passwordProblem(raw: string): PasswordProblem | null {
  // The server's validator decides, so the field and the route can never disagree.
  if (validatePassword(raw) !== null) return null;
  return Array.from(normalizePassword(raw)).length < MIN_PASSWORD_CHARS ? "too_short" : "too_long";
}

export { JOIN_CODE_LENGTH, MAX_PASSWORD_CHARS, MIN_PASSWORD_CHARS };
