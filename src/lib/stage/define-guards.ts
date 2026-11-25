// Define-stage guards (pure): the problem (How Might We) and the values must come from the
// students' own words. The model may save them; the server decides whether that is allowed.
import type { ValueItem } from "@/lib/types";
import { wordCount } from "./student-input";
import { appearsIn, coverage, recentOwn, sameText, type StudentText } from "./text-match";

/** An HMW sentence needs at least this many words. */
export const MIN_HMW_WORDS = 8;
/** `problem` looks at this many of the latest student messages. */
export const HMW_WINDOW = 3;
/** Values (and the problem's main value) look at this many of the latest student messages. */
export const VALUES_WINDOW = 6;
/** Share of a value's words that must appear in one student message (a close paraphrase). */
export const VALUE_MATCH = 0.6;

// "How might we" openers in Hebrew, English and Arabic (Unicode-aware start boundary).
const HMW_OPENER =
  /(?<![\p{L}\p{N}])(?:ו?(?:איך|כיצד)\s+(?:נוכל|אפשר|ניתן|נצליח|אנחנו\s+יכולים|אנו\s+יכולים)|how\s+(?:might|can|could)\s+we|كيف\s+(?:يمكننا|يمكن\s+لنا|نستطيع|بإمكاننا))(?![\p{L}\p{N}])/giu;
const SENTENCE_END = /[?.!؟\n]/u;

/** Every HMW sentence in the text: from the opener to the end of its sentence. */
export function hmwSentences(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(HMW_OPENER)) {
    const rest = text.slice(match.index);
    const end = rest.slice(match[0].length).search(SENTENCE_END);
    const sentence = end < 0 ? rest : rest.slice(0, match[0].length + end + 1);
    found.push(sentence.trim());
  }
  return found;
}

/** HMW sentences of 8+ words written by the team in its last 3 messages (own words only). */
export function teamHmwSentences(messages: readonly StudentText[]): string[] {
  return recentOwn(messages, HMW_WINDOW)
    .flatMap((m) => hmwSentences(m.text))
    .filter((s) => wordCount(s) >= MIN_HMW_WORDS);
}

/** True when one of the last 3 student messages contains the team's own HMW sentence. */
export function studentWroteHmw(messages: readonly StudentText[]): boolean {
  return teamHmwSentences(messages).length > 0;
}

/**
 * `hmw` is a faithful copy of `sentence`: almost nothing added (80% of its words are in the
 * sentence) and almost nothing dropped (it keeps 70% of the sentence's words).
 */
export function isFaithfulHmw(hmw: string, sentence: string): boolean {
  return coverage(hmw, sentence) >= 0.8 && coverage(sentence, hmw) >= 0.7;
}

/** The value appears (or is a close paraphrase) in one of the recent student messages. */
export function valueFromStudents(value: string, messages: readonly StudentText[]): boolean {
  return recentOwn(messages, VALUES_WINDOW).some((m) => appearsIn(value, m.text, VALUE_MATCH));
}

export interface ProblemInput {
  hmw: string;
  mainValue: string;
}

/** Null when the problem may be saved, else the reason (for the server log). */
export function checkProblem(input: ProblemInput, messages: readonly StudentText[]): string | null {
  const sentences = teamHmwSentences(messages);
  if (sentences.length === 0) {
    return `no "how might we" sentence of ${MIN_HMW_WORDS}+ words by the team in their last ${HMW_WINDOW} messages`;
  }
  if (!sentences.some((s) => isFaithfulHmw(input.hmw, s))) {
    return "hmw is not the team's own sentence";
  }
  if (!valueFromStudents(input.mainValue, messages)) {
    return "main value does not come from the students' words";
  }
  return null;
}

/**
 * Null when this value may be saved: it was saved before (re-prioritising is fine) or it comes
 * from a recent student message. Never from the companion's text.
 */
export function checkValue(
  value: string,
  messages: readonly StudentText[],
  saved: readonly ValueItem[],
): string | null {
  if (saved.some((v) => sameText(v.value, value))) return null;
  if (valueFromStudents(value, messages)) return null;
  return "value does not come from the students' words";
}

/** Upserts one value (same value text -> replaced), ordered by priority (1 first). */
export function upsertValue(items: readonly ValueItem[], item: ValueItem): ValueItem[] {
  const rest = items.filter((v) => !sameText(v.value, item.value));
  return [...rest, item].sort((a, b) => a.priority - b.priority);
}
