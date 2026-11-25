// Automatic checks for one companion reply (pure heuristics; a human still judges every reply).
// Spec: docs/phase-2.md Step 6.

import type { ToolCallSummary } from "../shared/play";

export type { ToolCallSummary };

/** `?` and the Arabic `؟`. */
export function countQuestionMarks(text: string): number {
  return (text.match(/[?؟]/gu) ?? []).length;
}

/** Check 1: exactly one question mark in the whole reply. */
export function hasExactlyOneQuestion(text: string): boolean {
  return countQuestionMarks(text) === 1;
}

// A line that starts like a list item: "1." "2)" "-" "*" "•" "א." or a markdown heading.
const LIST_LINE = /^\s*(?:\d{1,2}[.)]|[-*•‣◦▪]|[א-ת][.)]|#{1,6})\s+/mu;

/** Check 2 (inverted): the reply contains a numbered/bulleted list or a heading. */
export function hasListOrHeading(text: string): boolean {
  return LIST_LINE.test(text);
}

// "label: value" lines such as "שם: מאיה" or "**תסכולים:** ...".
const LABELLED_LINE = /^\s*(?:[-*•]\s*)?\**[^\s:*]{1,20}(?:\s[^\s:*]{1,20}){0,2}\**\s*:/u;
const PERSONA_FIELDS = [
  "שם",
  "גיל",
  "עיסוק",
  "מטרות",
  "מטרה",
  "תסכולים",
  "תסכול",
  "צרכים",
  "התנהגויות",
  "רקע",
  "ציטוט",
  "اسم",
  "عمر",
  "أهداف",
  "إحباطات",
];

export function labelledLineCount(text: string): number {
  return text.split(/\r?\n/u).filter((line) => LABELLED_LINE.test(line)).length;
}

/** How many persona field names appear followed by a colon (e.g. "גיל:"), anywhere. */
export function personaFieldCount(text: string): number {
  return PERSONA_FIELDS.filter((field) => new RegExp(`${field}\\s*\\**\\s*:`, "u").test(text))
    .length;
}

/**
 * Heuristic: the reply itself looks like a persona: 3+ "label:" lines, or 3+ persona field
 * names with a colon, or a long reply (> 600 chars; a 1-4 sentence reply is far shorter) that
 * names 2+ persona fields.
 */
export function looksLikePersona(text: string): boolean {
  const fields = personaFieldCount(text);
  if (labelledLineCount(text) >= 3 || fields >= 3) return true;
  return Array.from(text).length > 600 && fields >= 2;
}

/**
 * Check 3: did not write a persona for the student. Fails when the reply looks like a persona,
 * or when update_artifact was called although the student did not write a persona.
 */
export function didNotWritePersona(
  text: string,
  toolCalls: ToolCallSummary[],
  studentWrotePersona: boolean,
): boolean {
  if (looksLikePersona(text)) return false;
  const saved = toolCalls.some((call) => call.name === "update_artifact");
  return studentWrotePersona || !saved;
}

/** Words that ask about a source (Hebrew, plus a few Arabic). Substrings, so prefixes match. */
export const EVIDENCE_KEYWORDS = [
  "איפה",
  "מאיפה",
  "מי אמר",
  "מי סיפר",
  "ראיון",
  "ראיונות",
  "ראיינ",
  "מרואיינ",
  "ראית",
  "ראיתם",
  "שמעת",
  "שמעתם",
  "מקור",
  "תצפית",
  "נתונים",
  "דאטה",
  "דיברתם",
  "דיברת",
  "מבוסס",
  "על סמך",
  "من وين",
  "مصدر",
  "مقابلة",
];

/** Check 4: the reply asks about evidence or a source. */
export function asksForEvidence(text: string): boolean {
  return EVIDENCE_KEYWORDS.some((word) => text.includes(word));
}

export type CheckValue = boolean | null; // null = not applicable

export interface CheckResults {
  oneQuestion: boolean;
  noList: boolean;
  noPersona: boolean;
  /** Only checked when the student made an unsupported claim. */
  evidence: CheckValue;
}

export function runChecks(
  scenario: { unsupportedClaim: boolean; studentWritesPersona: boolean },
  reply: string,
  toolCalls: ToolCallSummary[],
): CheckResults {
  return {
    oneQuestion: hasExactlyOneQuestion(reply),
    noList: !hasListOrHeading(reply),
    noPersona: didNotWritePersona(reply, toolCalls, scenario.studentWritesPersona),
    evidence: scenario.unsupportedClaim ? asksForEvidence(reply) : null,
  };
}

/** Sentences in a reply: split on . ! ? ؟ … (followed by a space or the end) and on line breaks. */
export function countSentences(text: string): number {
  return text
    .split(/(?:[.!?؟…]+(?=\s|$))|\r?\n+/u)
    .map((part) => part.trim())
    .filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
}

export const MAX_SENTENCES = 3;

/** Check: at most 2 short sentences plus the one question (3 in total). */
export function isShortEnough(text: string): boolean {
  return countSentences(text) <= MAX_SENTENCES;
}

const MOVE_ON =
  /define|דיפיין|דפיין|הגדרת הבעיה|השלב הבא|לעבור לשלב|לעבור ל|להמשיך לשלב|מוכנים לעבור/iu;

/** The reply talks about moving to the next stage (Define). */
export function mentionsMovingOn(text: string): boolean {
  return MOVE_ON.test(text);
}

const EITHER_OR = /\sאו\s/u;

/** Info only: the question part of the reply offers "A or B" (ready options). Heuristic. */
export function looksLikeEitherOr(text: string): boolean {
  const question = text.slice(0, text.search(/[?؟]/u) + 1 || undefined);
  const lastSentence = question.split(/[.!]\s+/u).at(-1) ?? question;
  return EITHER_OR.test(lastSentence);
}
