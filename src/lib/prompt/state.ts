// The dynamic layers of the system prompt: artifacts block and state block (pure).
import { intensityFor } from "@/lib/stage/intensity";
import { nextStage, stageIndex } from "@/lib/stage/order";
import { transitionConditionsMet, type StageState } from "@/lib/stage/transitions";
import { STAGES, type Intensity, type StageId } from "@/lib/types";

export interface PromptState {
  stage: StageId;
  intensity: Intensity;
  /** Answered questions in this stage, including the current student message. */
  questionsAnswered: number;
  transitionReady: boolean;
  nextStage: StageId | null;
  /** The saved persona text, if any. */
  persona: string | null;
}

/**
 * State for the turn being answered: the current student message is counted (it is persisted
 * with the reply in completeTurn).
 */
export function promptStateFor(conversation: StageState, questionAnswered: boolean): PromptState {
  const questionsAnswered = conversation.questionsAnsweredInStage + (questionAnswered ? 1 : 0);
  const studentMessagesInStage = Math.floor(conversation.messagesInStage / 2) + 1;
  const persona = conversation.artifacts.persona?.content.trim() || null;
  return {
    stage: conversation.stage,
    intensity: intensityFor(conversation.stage, questionsAnswered, studentMessagesInStage),
    questionsAnswered,
    transitionReady: transitionConditionsMet({
      ...conversation,
      questionsAnsweredInStage: questionsAnswered,
    }),
    nextStage: nextStage(conversation.stage),
    persona,
  };
}

const INTENSITY_MEANING: Record<Intensity, string> = {
  HIGH: "HIGH = questions only; no suggestions and no example answers.",
  MEDIUM: "MEDIUM = questions; you may give one short hint or a direction to look at.",
  LOW: "LOW = you may reflect back and summarise, and you may suggest moving to the next stage.",
};

export function artifactsBlock(state: PromptState): string | null {
  if (!state.persona) return null;
  return [
    "# Saved artifacts",
    "The team's persona, as saved from their own words (between the markers):",
    "<<<PERSONA",
    state.persona,
    "PERSONA>>>",
  ].join("\n");
}

export function stateBlock(state: PromptState): string {
  const position = `${stageIndex(state.stage) + 1} of ${STAGES.length}`;
  const transition = state.nextStage
    ? `Transition conditions to ${state.nextStage} met: ${state.transitionReady ? "yes" : "no"}.`
    : "This is the last stage.";
  return [
    "# Current state",
    `Stage: ${state.stage} (${position}). Intensity: ${state.intensity}. Questions answered in this stage: ${state.questionsAnswered}.`,
    transition,
    `Intensity levels: ${INTENSITY_MEANING.HIGH} ${INTENSITY_MEANING.MEDIUM} ${INTENSITY_MEANING.LOW}`,
  ].join("\n");
}
