// Prototype-stage guards (pure, docs/must-list-contract.md "Track B"). The plan must be the team's
// own words; the companion's wireframes and simulated reactions need a plan saved in an EARLIER
// turn. The model proposes, the server decides.
import type { Artifacts, PrototypePlanArtifact, StageId, WireframeVersion } from "@/lib/types";
import { isKnownStakeholder } from "./own-match";
import { wordCount } from "./student-input";
import { appearsIn, recentOwn, type StudentText } from "./text-match";

/** The plan's fields come from this many of the latest student messages. */
export const PLAN_WINDOW = 6;
/** Every plan field needs at least this many words. */
export const MIN_PLAN_FIELD_WORDS = 3;
/** Share of a field's words that must be in one student message (as for Define's values). */
export const PLAN_MATCH = 0.6;

export const PLAN_FIELDS = ["description", "users", "task", "testGoal", "successSignal"] as const;
export type PlanField = (typeof PLAN_FIELDS)[number];
export type PlanInput = Pick<PrototypePlanArtifact, PlanField>;

/** Code points per field. */
export const PLAN_LIMITS: Record<PlanField, number> = {
  description: 400,
  users: 200,
  task: 200,
  testGoal: 300,
  successSignal: 300,
};

export const MAX_WIREFRAME_VERSIONS = 20;
export const MAX_WIREFRAMES_PER_TURN = 1;
export const MAX_CHANGE_NOTE_CHARS = 200;
export const MAX_SIMULATIONS = 12;
export const MAX_SIMULATIONS_PER_TURN = 2;

/** Null when the plan may be saved: every field is 3+ words the team wrote in its last 6 messages. */
export function checkPrototypePlan(
  plan: PlanInput,
  messages: readonly StudentText[],
): string | null {
  const own = recentOwn(messages, PLAN_WINDOW);
  for (const field of PLAN_FIELDS) {
    if (wordCount(plan[field]) < MIN_PLAN_FIELD_WORDS) {
      return `${field} needs ${MIN_PLAN_FIELD_WORDS}+ words`;
    }
    if (!own.some((m) => appearsIn(plan[field], m.text, PLAN_MATCH))) {
      return `${field} does not come from the students' words`;
    }
  }
  return null;
}

/** The newest wireframe version (highest number), or null. */
export function latestWireframe(artifacts: Pick<Artifacts, "wireframes">): WireframeVersion | null {
  let latest: WireframeVersion | null = null;
  for (const w of artifacts.wireframes?.items ?? []) {
    if (!latest || w.number > latest.number) latest = w;
  }
  return latest;
}

/**
 * Null when the companion may draw a wireframe now. `saved` = the artifacts BEFORE this turn:
 * the plan (and, in Test, the team's accepted or modified change) must come from an earlier turn.
 * In Test it needs a decision newer than the latest wireframe.
 */
export function checkRenderWireframe(stage: StageId, saved: Artifacts): string | null {
  if (stage !== "prototype" && stage !== "test") {
    return "render_wireframe is only available in prototype and test";
  }
  if (!saved.prototypePlan)
    return "render_wireframe needs a prototype plan saved in an earlier turn";
  if ((saved.wireframes?.items.length ?? 0) >= MAX_WIREFRAME_VERSIONS) {
    return `limit: at most ${MAX_WIREFRAME_VERSIONS} wireframe versions`;
  }
  if (stage === "test") {
    const since = latestWireframe(saved)?.createdAt ?? -Infinity;
    const accepted = (saved.changeDecisions?.items ?? []).some(
      (d) => d.decision !== "rejected" && d.createdAt > since,
    );
    if (!accepted) {
      return "in test, render_wireframe needs an accepted or modified change newer than the latest wireframe";
    }
  }
  return null;
}

export interface SimulationInput {
  stakeholder: string;
  /** Simulations already accepted in this turn. */
  acceptedThisTurn: number;
}

/**
 * Null when the companion may voice a simulated stakeholder reaction. Prototype only (in Test the
 * companion never plays the customer); plan and at least one wireframe saved in an earlier turn;
 * a stakeholder the team already named; at most 2 per turn and 12 in all.
 */
export function checkSimulation(
  stage: StageId,
  saved: Artifacts,
  input: SimulationInput,
  briefStakeholders: string,
  messages: readonly StudentText[],
): string | null {
  if (stage !== "prototype") return "simulate_stakeholder is only available in prototype";
  if (!saved.prototypePlan) {
    return "simulate_stakeholder needs a prototype plan saved in an earlier turn";
  }
  if (!latestWireframe(saved)) {
    return "simulate_stakeholder needs a wireframe saved in an earlier turn";
  }
  if (input.acceptedThisTurn >= MAX_SIMULATIONS_PER_TURN) {
    return `max ${MAX_SIMULATIONS_PER_TURN} simulations per turn`;
  }
  if ((saved.simulations?.items.length ?? 0) + input.acceptedThisTurn >= MAX_SIMULATIONS) {
    return `limit: at most ${MAX_SIMULATIONS} simulations`;
  }
  if (!isKnownStakeholder(input.stakeholder, saved, briefStakeholders, messages)) {
    return "the stakeholder is not one the team named";
  }
  return null;
}

/** Leaving Prototype: a saved plan and at least one wireframe. */
export function prototypeDone(artifacts: Pick<Artifacts, "prototypePlan" | "wireframes">): boolean {
  return Boolean(artifacts.prototypePlan) && (artifacts.wireframes?.items.length ?? 0) > 0;
}
