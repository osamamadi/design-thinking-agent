// Pure stage rules: order, intensity, "question answered", transitions.
export { isStageErrorCode, parseStageActionBody, STAGE_ERROR_STATUS } from "./body";
export { isEarlier, isStageId, nextStage, stageFileName, stageIndex } from "./order";
export {
  containsQuestion,
  intensityFor,
  isQuestionAnswered,
  MIN_ANSWER_WORDS,
  PERMISSIVE_STAGES,
  previousCompanionText,
  wordCount,
} from "./intensity";
export {
  applyTransition,
  canGoBack,
  MIN_QUESTIONS_TO_ADVANCE,
  pendingTransition,
  REQUIRED_ARTIFACT,
  transitionConditionsMet,
  validateTransition,
  type StageChange,
  type StageState,
  type TransitionCheck,
} from "./transitions";
