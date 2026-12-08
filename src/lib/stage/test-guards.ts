// Test-stage guards (pure, docs/must-list-contract.md "Track B"). Questions, feedback and change
// decisions are saved only from the team's own recent words. Vague feedback is a SOFT warning:
// saved with `warning: "vague"`, never refused.
import type { Artifacts, TestFeedbackItem, TestQuestion } from "@/lib/types";
import {
  copiedSimulation,
  findOwnMessage,
  isKnownStakeholder,
  STAKEHOLDER_MATCH,
  STAKEHOLDER_WINDOW,
} from "./own-match";
import { wordCount } from "./student-input";
import {
  contentWords,
  MATCH_THRESHOLD,
  sameText,
  words,
  wordForms,
  type StudentText,
} from "./text-match";

/** Questions, feedback and decisions come from this many of the latest student messages. */
export const TEST_WINDOW = 3;
export const MIN_QUESTION_WORDS = 3;
export const MIN_CHANGE_WORDS = 2;
export const MIN_REASON_WORDS = 3;
export const MAX_TEST_QUESTIONS = 20;
export const MAX_TEST_FEEDBACK = 30;
export const MAX_CHANGE_DECISIONS = 20;
export const MAX_QUESTION_CHARS = 300;
export const MAX_FEEDBACK_CHARS = 600;
export const MAX_DECISION_CHARS = 300;
/** Feedback shorter than this is vague. */
export const MIN_CONCRETE_FEEDBACK_WORDS = 8;
/** Feedback that holds a generic phrase needs this many OTHER content words to be concrete. */
export const MIN_OTHER_CONTENT_WORDS = 5;

/** Generic praise in Hebrew, Arabic and English (normalised like any text; see isVagueFeedback). */
export const GENERIC_FEEDBACK_PHRASES = [
  "היה בסדר",
  "זה בסדר",
  "בסדר גמור",
  "הכל בסדר",
  "הכל טוב",
  "היה טוב",
  "זה טוב",
  "הם אהבו",
  "היא אהבה",
  "הוא אהב",
  "אהבו את זה",
  "אהבו",
  "אהבה",
  "נחמד",
  "נחמדה",
  "היה נחמד",
  "מגניב",
  "סבבה",
  "לא רע",
  "מעולה",
  "יפה",
  "מרוצים",
  "מרוצה",
  "جيد",
  "جيدا",
  "كان جيد",
  "عجبهم",
  "أعجبهم",
  "اعجبهم",
  "عجبه",
  "حلو",
  "كويس",
  "ممتاز",
  "لطيف",
  "it was fine",
  "it's fine",
  "fine",
  "they liked it",
  "they loved it",
  "liked it",
  "loved it",
  "nice",
  "good",
  "looks good",
  "cool",
  "great",
  "not bad",
  "ok",
  "okay",
];

// Fillers that carry no concrete content in feedback.
const FILLERS = new Set(
  [
    "ממש",
    "מאוד",
    "כאילו",
    "די",
    "היה",
    "הייתה",
    "היו",
    "כולם",
    "לכולם",
    "really",
    "very",
    "just",
    "was",
    "were",
    "all",
    "everyone",
    "جدا",
    "كان",
    "كانت",
  ].flatMap(words),
);

const PHRASES = GENERIC_FEEDBACK_PHRASES.map(words).filter((p) => p.length > 0);

/** Same word up to a one-letter prefix (exact forms; a soft check, so no fuzzy endings). */
const sameForm = (a: string, b: string) => {
  const fb = wordForms(b);
  return wordForms(a).some((x) => fb.includes(x));
};

/** Index sets of every generic phrase found in the words. */
function genericPositions(list: readonly string[]): Set<number> {
  const hit = new Set<number>();
  for (const phrase of PHRASES) {
    for (let i = 0; i + phrase.length <= list.length; i++) {
      if (phrase.every((w, j) => sameForm(list[i + j], w))) {
        phrase.forEach((_, j) => hit.add(i + j));
      }
    }
  }
  return hit;
}

/**
 * Vague = fewer than 8 words, or built around a generic phrase ("היה בסדר", "they liked it",
 * "عجبهم") with fewer than 5 other content words. A concrete quote that happens to contain
 * "נחמד" is not vague.
 */
export function isVagueFeedback(text: string): boolean {
  if (wordCount(text) < MIN_CONCRETE_FEEDBACK_WORDS) return true;
  const list = words(text);
  const hit = genericPositions(list);
  if (hit.size === 0) return false;
  const content = new Set(contentWords(text));
  const other = list.filter((w, i) => !hit.has(i) && content.has(w) && !FILLERS.has(w));
  return other.length < MIN_OTHER_CONTENT_WORDS;
}

export type Saved<T> = { ok: true; authorName?: string; value: T } | { ok: false; reason: string };

const withAuthor = <T>(value: T, authorName: string | undefined): Saved<T> =>
  authorName ? { ok: true, value, authorName } : { ok: true, value };

/** A test question in the team's own words; its stakeholder is kept only if the team named it. */
export function checkTestQuestion(
  input: { question: string; stakeholder?: string },
  messages: readonly StudentText[],
  saved: readonly TestQuestion[],
): Saved<{ stakeholder?: string }> {
  if (wordCount(input.question) < MIN_QUESTION_WORDS) {
    return { ok: false, reason: `a question needs ${MIN_QUESTION_WORDS}+ words` };
  }
  if (saved.length >= MAX_TEST_QUESTIONS) {
    return { ok: false, reason: `limit: at most ${MAX_TEST_QUESTIONS} questions` };
  }
  if (saved.some((q) => sameText(q.question, input.question))) {
    return { ok: false, reason: "duplicate question" };
  }
  const match = findOwnMessage(input.question, messages, TEST_WINDOW, MATCH_THRESHOLD);
  if (!match) {
    return { ok: false, reason: `the question is not in the team's last ${TEST_WINDOW} messages` };
  }
  const named =
    input.stakeholder &&
    findOwnMessage(input.stakeholder, messages, STAKEHOLDER_WINDOW, STAKEHOLDER_MATCH);
  return withAuthor(named ? { stakeholder: input.stakeholder } : {}, match.authorName);
}

/** Refusal reason when the feedback is a saved simulation (the companion's own assumption). */
export const SIMULATED_FEEDBACK_REASON =
  "the feedback repeats a saved simulated reaction, not a real person's words";

/**
 * Real feedback as the team reported it. Never refused for being vague (that is a warning).
 * Refused when it is a saved simulated reaction pasted back: only real people's words count.
 */
export function checkTestFeedback(
  input: { stakeholder: string; feedback: string },
  messages: readonly StudentText[],
  artifacts: Pick<Artifacts, "problem" | "values" | "testFeedback" | "simulations">,
  briefStakeholders: string,
): Saved<{ vague: boolean }> {
  const saved: readonly TestFeedbackItem[] = artifacts.testFeedback?.items ?? [];
  if (saved.length >= MAX_TEST_FEEDBACK) {
    return { ok: false, reason: `limit: at most ${MAX_TEST_FEEDBACK} feedback items` };
  }
  if (saved.some((f) => sameText(f.feedback, input.feedback))) {
    return { ok: false, reason: "duplicate feedback" };
  }
  const simulation = copiedSimulation(input.feedback, artifacts.simulations?.items ?? []);
  if (simulation) {
    return { ok: false, reason: `${SIMULATED_FEEDBACK_REASON} (${simulation.id})` };
  }
  const match = findOwnMessage(input.feedback, messages, TEST_WINDOW, MATCH_THRESHOLD);
  if (!match) {
    return { ok: false, reason: `the feedback is not in the team's last ${TEST_WINDOW} messages` };
  }
  if (!isKnownStakeholder(input.stakeholder, artifacts, briefStakeholders, messages)) {
    return { ok: false, reason: "the stakeholder is not one the team named" };
  }
  return withAuthor({ vague: isVagueFeedback(input.feedback) }, match.authorName);
}

/** The team's decision on one saved feedback item: the change and the reason in its own words. */
export function checkChangeDecision(
  input: { feedbackId: string; change: string; reason: string },
  messages: readonly StudentText[],
  artifacts: Pick<Artifacts, "testFeedback" | "changeDecisions">,
): Saved<null> {
  if (!(artifacts.testFeedback?.items ?? []).some((f) => f.id === input.feedbackId)) {
    return { ok: false, reason: "unknown feedback id" };
  }
  if ((artifacts.changeDecisions?.items.length ?? 0) >= MAX_CHANGE_DECISIONS) {
    return { ok: false, reason: `limit: at most ${MAX_CHANGE_DECISIONS} decisions` };
  }
  if (wordCount(input.change) < MIN_CHANGE_WORDS) {
    return { ok: false, reason: `the change needs ${MIN_CHANGE_WORDS}+ words` };
  }
  if (wordCount(input.reason) < MIN_REASON_WORDS) {
    return { ok: false, reason: `the reason needs ${MIN_REASON_WORDS}+ words` };
  }
  const change = findOwnMessage(input.change, messages, TEST_WINDOW, MATCH_THRESHOLD);
  if (!change) return { ok: false, reason: "the change is not in the team's recent messages" };
  if (!findOwnMessage(input.reason, messages, TEST_WINDOW, MATCH_THRESHOLD)) {
    return { ok: false, reason: "the reason is not in the team's recent messages" };
  }
  return withAuthor(null, change.authorName);
}
