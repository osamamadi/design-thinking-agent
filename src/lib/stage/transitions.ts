// Stage transition rules (pure, docs/phase-2-contract.md "Stage rules").
import {
  STAGES,
  type Artifacts,
  type BriefPointer,
  type Project,
  type PendingTransition,
  type StageHistoryEntry,
  type StageId,
  type StageInitiator,
} from "@/lib/types";
import { convergentDone, MIN_RATED_IDEAS } from "./convergent-guards";
import { enoughIdeas, MIN_IDEAS_TO_CONVERGE } from "./ideate-guards";
import { isEarlier, nextStage } from "./order";
import { prototypeDone } from "./prototype-guards";

/** Server minimum of answered questions before leaving a stage. */
export const MIN_QUESTIONS_TO_ADVANCE = 2;

/** What a stage must have saved before the team can leave it (checked on the saved artifacts). */
export interface ArtifactRequirement {
  /** Short description for the server log and the prompt's state block. */
  describe: string;
  met: (artifacts: Artifacts) => boolean;
}

/**
 * Artifacts a stage must have before the team can leave it (docs/phase-4-contract.md).
 * Extension point: later stages add entries here together with their artifact types.
 */
export const REQUIRED_ARTIFACTS: Partial<Record<StageId, ArtifactRequirement>> = {
  empathy: {
    describe: "persona",
    met: (a) => Boolean(a.persona?.content.trim()),
  },
  define: {
    describe: "problem (HMW) and at least one value tied to a stakeholder",
    met: (a) =>
      Boolean(a.problem?.hmw.trim()) &&
      (a.values?.items ?? []).some((v) => v.value.trim() && v.stakeholder.trim()),
  },
  "ideate-divergent": {
    describe: `${MIN_IDEAS_TO_CONVERGE}+ ideas, at least half by the team`,
    met: (a) => enoughIdeas(a.ideas),
  },
  "ideate-convergent": {
    describe: `${MIN_RATED_IDEAS}+ rated ideas and a chosen idea with a justification`,
    met: (a) => convergentDone(a),
  },
  prototype: {
    describe: "a prototype plan in the team's words and at least one wireframe",
    met: (a) => prototypeDone(a),
  },
  // Test has no next stage: the cycle stays open (back to an earlier stage, or the end screen).
};

/**
 * Stages the team cannot leave until it said where its information comes from (interviews,
 * observations or data). Recorded by the server through the `record_evidence` tool.
 */
export const STAGES_REQUIRING_EVIDENCE: readonly StageId[] = ["empathy"];

export type TransitionCheck = { ok: true } | { ok: false; reason: string };

/** The parts of a project the transition rules look at. */
export type StageState = Pick<
  Project,
  | "stage"
  | "stageHistory"
  | "completedStages"
  | "questionsAnsweredInStage"
  | "messagesInStage"
  | "artifacts"
  | "evidence"
>;

/** Forward move only: exactly the next stage, enough answered questions, the required artifacts. */
export function validateTransition(state: StageState, to: StageId): TransitionCheck {
  const next = nextStage(state.stage);
  if (!next || to !== next) return { ok: false, reason: `not the next stage (next: ${next})` };
  if (state.questionsAnsweredInStage < MIN_QUESTIONS_TO_ADVANCE) {
    return { ok: false, reason: `only ${state.questionsAnsweredInStage} questions answered` };
  }
  const required = REQUIRED_ARTIFACTS[state.stage];
  if (required && !required.met(state.artifacts)) {
    return { ok: false, reason: `missing artifact: ${required.describe}` };
  }
  if (STAGES_REQUIRING_EVIDENCE.includes(state.stage) && !state.evidence) {
    return { ok: false, reason: "no source of information recorded" };
  }
  return { ok: true };
}

/** Whether the companion may suggest moving on now (for the prompt's state block). */
export function transitionConditionsMet(state: StageState): boolean {
  const next = nextStage(state.stage);
  return next !== null && validateTransition(state, next).ok;
}

/** The stage fields written when the stage changes. */
export interface StageChange {
  stage: StageId;
  stageEnteredAt: number;
  stageHistory: StageHistoryEntry[];
  completedStages: StageId[];
  questionsAnsweredInStage: 0;
  messagesInStage: 0;
  pendingTransition: null;
}

/**
 * Moves to `to` (forward or back; callers validate first). Resets the counters, appends a history
 * entry, clears the pending suggestion and keeps artifacts. Forward adds the old stage to
 * `completedStages`; back trims it to the stages before the target.
 */
export function applyTransition(
  state: StageState & { brief?: BriefPointer | null },
  to: StageId,
  initiatedBy: StageInitiator,
  now: number,
): StageChange {
  const briefVersionId = state.brief?.versionId ?? null;
  const forward = isEarlier(state.stage, to);
  const completed = forward
    ? [...new Set([...state.completedStages, state.stage])]
    : state.completedStages.filter((s) => isEarlier(s, to));
  return {
    stage: to,
    stageEnteredAt: now,
    stageHistory: [
      ...state.stageHistory,
      {
        from: state.stage,
        to,
        at: now,
        initiatedBy,
        briefVersionId,
        messagesInStage: state.messagesInStage,
      },
    ],
    completedStages: STAGES.filter((s) => completed.includes(s)),
    questionsAnsweredInStage: 0,
    messagesInStage: 0,
    pendingTransition: null,
  };
}

/** Going back is allowed to any strictly earlier stage, with no other conditions. */
export function canGoBack(state: Pick<Project, "stage">, to: StageId): boolean {
  return isEarlier(to, state.stage);
}

export function pendingTransition(to: StageId, reason: string, now: number): PendingTransition {
  return { to, reason, suggestedAt: now };
}
