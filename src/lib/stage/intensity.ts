// Intensity levels and the "question answered" rule (pure, docs/phase-2-contract.md).
import type { Intensity, Message, StageId } from "@/lib/types";
import { isShortcutRequest, looksPasted, MIN_ANSWER_WORDS, wordCount } from "./student-input";

export { MIN_ANSWER_WORDS, wordCount };

/** Stages where suggestions are allowed from the first student idea (explicit exception). */
export const PERMISSIVE_STAGES: readonly StageId[] = ["ideate-divergent"];

/**
 * 0-1 answered -> HIGH, 2-3 -> MEDIUM, 4+ -> LOW.
 * Exception: in `ideate-divergent` the companion is LOW-style permissive as soon as the student
 * has written at least one message in the stage (`studentMessagesInStage`, counting the current one).
 */
export function intensityFor(
  stage: StageId,
  questionsAnswered: number,
  studentMessagesInStage: number,
): Intensity {
  if (PERMISSIVE_STAGES.includes(stage) && studentMessagesInStage >= 1) return "LOW";
  if (questionsAnswered >= 4) return "LOW";
  if (questionsAnswered >= 2) return "MEDIUM";
  return "HIGH";
}

export function containsQuestion(text: string): boolean {
  return text.includes("?") || text.includes("؟");
}

/**
 * The student answered a question: their message has at least 4 words, is not a shortcut request
 * ("write me a persona") and not a pasted text, AND the last companion message before it
 * contains a question mark (`?` or `؟`).
 */
export function isQuestionAnswered(
  studentText: string,
  previousCompanionText: string | null | undefined,
): boolean {
  if (!previousCompanionText || !containsQuestion(previousCompanionText)) return false;
  if (wordCount(studentText) < MIN_ANSWER_WORDS) return false;
  return !isShortcutRequest(studentText) && !looksPasted(studentText);
}

/** Text of the last companion message before `current` (messages oldest first), or null. */
export function previousCompanionText(
  messages: Message[],
  current: Pick<Message, "id" | "createdAt">,
): string | null {
  const before = messages.filter(
    (m) => m.role === "companion" && m.id !== current.id && m.createdAt < current.createdAt,
  );
  return before.at(-1)?.text ?? null;
}
