// Stage transition rules (pure, docs/phase-2-contract.md "Stage rules").
import {
  STAGES,
  type Artifacts,
  type Conversation,
  type PendingTransition,
  type StageHistoryEntry,
  type StageId,
  type StageInitiator,
} from "@/lib/types";
import { isEarlier, nextStage } from "./order";

/** Server minimum of answered questions before leaving a stage. */
export const MIN_QUESTIONS_TO_ADVANCE = 2;

/**
 * Artifact a stage must have before the team can leave it. Extension point: later phases add
 * entries here (e.g. define -> problem statement) together with the artifact type.
 */
export const REQUIRED_ARTIFACT: Partial<Record<StageId, keyof Artifacts>> = {
  empathy: "persona",
};

/**
 * Stages the team cannot leave until it said where its information comes from (interviews,
 * observations or data). Recorded by the server through the `record_evidence` tool.
 */
export const STAGES_REQUIRING_EVIDENCE: readonly StageId[] = ["empathy"];

export type TransitionCheck = { ok: true } | { ok: false; reason: string };

/** The parts of a conversation the transition rules look at. */
export type StageState = Pick<
  Conversation,
  | "stage"
  | "stageHistory"
  | "completedStages"
  | "questionsAnsweredInStage"
  | "messagesInStage"
  | "artifacts"
  | "evidence"
>;

/** Forward move only: exactly the next stage, enough answered questions, the required artifact. */
export function validateTransition(state: StageState, to: StageId): TransitionCheck {
  const next = nextStage(state.stage);
  if (!next || to !== next) return { ok: false, reason: `not the next stage (next: ${next})` };
  if (state.questionsAnsweredInStage < MIN_QUESTIONS_TO_ADVANCE) {
    return { ok: false, reason: `only ${state.questionsAnsweredInStage} questions answered` };
  }
  const required = REQUIRED_ARTIFACT[state.stage];
  if (required && !state.artifacts[required]?.content.trim()) {
    return { ok: false, reason: `missing artifact: ${required}` };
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
  state: StageState,
  to: StageId,
  initiatedBy: StageInitiator,
  now: number,
): StageChange {
  const forward = isEarlier(state.stage, to);
  const completed = forward
    ? [...new Set([...state.completedStages, state.stage])]
    : state.completedStages.filter((s) => isEarlier(s, to));
  return {
    stage: to,
    stageEnteredAt: now,
    stageHistory: [
      ...state.stageHistory,
      { from: state.stage, to, at: now, initiatedBy, messagesInStage: state.messagesInStage },
    ],
    completedStages: STAGES.filter((s) => completed.includes(s)),
    questionsAnsweredInStage: 0,
    messagesInStage: 0,
    pendingTransition: null,
  };
}

/** Going back is allowed to any strictly earlier stage, with no other conditions. */
export function canGoBack(state: Pick<Conversation, "stage">, to: StageId): boolean {
  return isEarlier(to, state.stage);
}

export function pendingTransition(to: StageId, reason: string, now: number): PendingTransition {
  return { to, reason, suggestedAt: now };
}
