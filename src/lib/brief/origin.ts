// The brief origin question (pure, docs/phase-5-contract.md "Origin question"): asked once, never
// blocks. Due for a turn when the brief is what lets the team leave Empathy: the stage is empathy,
// the recorded source came from the brief, the question was never asked, and the transition
// conditions are met for this turn (the project before the turn plus this turn's answered
// question: the caller passes that as `transitionReady`). Stage rules do not change.
import type { EvidenceRecord, StageId } from "@/lib/types";

export interface OriginQuestionState {
  stage: StageId;
  evidence: EvidenceRecord | null;
  /** Absent (older callers) = never asked. */
  briefOriginAskedAt?: number | null;
}

export function originQuestionDue(state: OriginQuestionState, transitionReady: boolean): boolean {
  return (
    state.stage === "empathy" &&
    state.evidence?.origin === "brief" &&
    (state.briefOriginAskedAt ?? null) === null &&
    transitionReady
  );
}
