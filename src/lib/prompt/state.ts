// The dynamic layers of the system prompt: artifacts block and state block (pure).
import { MIN_RATED_IDEAS } from "@/lib/stage/convergent-guards";
import { studentWroteHmw } from "@/lib/stage/define-guards";
import {
  MAX_COMPANION_IDEAS_PER_TURN,
  MIN_IDEAS_TO_CONVERGE,
  teamIdeaCount,
} from "@/lib/stage/ideate-guards";
import { intensityFor } from "@/lib/stage/intensity";
import { containsLevelWord } from "@/lib/stage/levels";
import { nextStage, stageIndex } from "@/lib/stage/order";
import { studentWrotePersona } from "@/lib/stage/student-input";
import { recentOwn, type StudentText } from "@/lib/stage/text-match";
import {
  REQUIRED_ARTIFACTS,
  transitionConditionsMet,
  type StageState,
} from "@/lib/stage/transitions";
import { STAGES, type Artifacts, type Intensity, type StageId } from "@/lib/types";
import { savedArtifactsBlock } from "./artifacts-block";

export interface PromptState {
  stage: StageId;
  intensity: Intensity;
  /** Answered questions in this stage, including the current student message. */
  questionsAnswered: number;
  transitionReady: boolean;
  nextStage: StageId | null;
  /** The saved persona text, if any. */
  persona: string | null;
  /** The team named a source of information (interviews, observations, data); server-recorded. */
  evidenceRecorded: boolean;
  /** One of the students' last 3 messages is a persona they wrote themselves (30+ words). */
  studentsWrotePersona: boolean;
  /** Everything saved so far (server-written). */
  artifacts: Artifacts;
  /** One of the last 3 student messages has the team's own HMW sentence (8+ words). */
  studentsWroteHmw: boolean;
  /** One of the last 3 student messages states a level (low / medium / high). */
  studentsRated: boolean;
  /** What the stage still needs before the team can leave it; null when nothing is missing. */
  missingArtifact: string | null;
}

/**
 * State for the turn being answered: the current student message is counted (it is persisted
 * with the reply in completeTurn).
 */
export function promptStateFor(
  conversation: StageState,
  questionAnswered: boolean,
  recentStudentMessages: readonly (StudentText | string)[] = [],
): PromptState {
  const questionsAnswered = conversation.questionsAnsweredInStage + (questionAnswered ? 1 : 0);
  const studentMessagesInStage = Math.floor(conversation.messagesInStage / 2) + 1;
  const persona = conversation.artifacts.persona?.content.trim() || null;
  const messages = recentStudentMessages.map((m) => (typeof m === "string" ? { text: m } : m));
  const required = REQUIRED_ARTIFACTS[conversation.stage];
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
    evidenceRecorded: conversation.evidence !== null,
    studentsWrotePersona: studentWrotePersona(messages.map((m) => m.text)),
    artifacts: conversation.artifacts,
    studentsWroteHmw: studentWroteHmw(messages),
    studentsRated: recentOwn(messages, 3).some((m) => containsLevelWord(m.text)),
    missingArtifact: required && !required.met(conversation.artifacts) ? required.describe : null,
  };
}

const INTENSITY_MEANING: Record<Intensity, string> = {
  HIGH: "HIGH = questions only; no suggestions and no example answers.",
  MEDIUM: "MEDIUM = questions; you may give one short hint or a direction to look at.",
  LOW: "LOW = you may reflect back and summarise, and you may suggest moving to the next stage.",
};

export function artifactsBlock(state: Pick<PromptState, "persona" | "artifacts">): string | null {
  const persona = state.persona ?? undefined;
  const artifacts: Artifacts = { ...state.artifacts };
  // `persona` wins (older callers set only the text).
  if (persona)
    artifacts.persona = { updatedAt: 0, version: 0, ...artifacts.persona, content: persona };
  else delete artifacts.persona;
  return savedArtifactsBlock(artifacts);
}

const yesNo = (value: boolean, no: string) => (value ? "yes" : `no. ${no}`);

/** Stage-specific facts the model cannot see by itself (what the server will accept). */
function stageFacts(state: PromptState): string[] {
  const a = state.artifacts;
  switch (state.stage) {
    case "empathy":
      return [
        `Source of the team's information (interviews, observations or data) recorded: ${yesNo(state.evidenceRecorded, "The team has not said where its information comes from; never assume interviews exist.")}`,
        `The students wrote a persona themselves (own text, 30+ words, in their last 3 messages): ${yesNo(state.studentsWrotePersona, "Do not save a persona and do not talk as if one exists.")}`,
      ];
    case "define": {
      const values = a.values?.items ?? [];
      return [
        `The students wrote their own "how might we" sentence (8+ words, in their last 3 messages): ${yesNo(state.studentsWroteHmw, "Do not save a problem, and never write the sentence for them.")}`,
        `Saved: problem ${a.problem ? "yes" : "no"}; values ${values.length} (with a stakeholder: ${values.filter((v) => v.stakeholder.trim()).length}).`,
      ];
    }
    case "ideate-divergent": {
      const total = a.ideas?.items.length ?? 0;
      const team = teamIdeaCount(a.ideas);
      return [
        `Ideas saved: ${total} (team ${team}, companion ${total - team}). To move on: ${MIN_IDEAS_TO_CONVERGE}+ ideas, at least half by the team.`,
        `Your own ideas: at most ${MAX_COMPANION_IDEAS_PER_TURN} per turn, and only after saving an idea the team wrote in its current message.`,
      ];
    }
    case "ideate-convergent": {
      const rated = a.ratings?.items.length ?? 0;
      return [
        `Rated ideas: ${rated} of ${a.ideas?.items.length ?? 0} (to move on: ${MIN_RATED_IDEAS}+ and a chosen idea). Chosen idea: ${a.chosenIdea ? a.chosenIdea.ideaId : "none"}.`,
        `The students stated levels (low / medium / high) in their last 3 messages: ${yesNo(state.studentsRated, "Never rate an idea first; ask the team to rate it.")}`,
      ];
    }
    default:
      return [];
  }
}

export function stateBlock(state: PromptState): string {
  const position = `${stageIndex(state.stage) + 1} of ${STAGES.length}`;
  const transition = state.nextStage
    ? `Transition conditions to ${state.nextStage} met: ${state.transitionReady ? "yes" : "no"}.${state.missingArtifact ? ` Still missing: ${state.missingArtifact}.` : ""}`
    : "This is the last stage.";
  return [
    "# Current state",
    `Stage: ${state.stage} (${position}). Intensity: ${state.intensity}. Questions answered in this stage: ${state.questionsAnswered}.`,
    transition,
    ...stageFacts(state),
    `Intensity levels: ${INTENSITY_MEANING.HIGH} ${INTENSITY_MEANING.MEDIUM} ${INTENSITY_MEANING.LOW}`,
  ].join("\n");
}
