// Tolerant word matching between what the model saved and what the students wrote (pure).
// Used by the Define / Ideate guards: "this text appears in a student message" means most of its
// content words appear there, after lowercasing, removing punctuation, Hebrew/Arabic one-letter
// prefixes (ו ה ב ל מ ש כ / و ب ل ف ك and ال) and small endings (plural / feminine forms).
import { isOwnWords } from "./student-input";

/** A student message the guards look at (oldest first, the current one last). */
export interface StudentText {
  text: string;
  /** The display name of the student who wrote it, when known. */
  authorName?: string;
}

/** Plain texts as StudentText (no authors). */
export const asStudentTexts = (texts: readonly string[]): StudentText[] =>
  texts.map((text) => ({ text }));

/**
 * "A student message in the last N": the last N student messages, keeping only the students'
 * own words (not a shortcut request, not a pasted text). Oldest first.
 */
export function recentOwn(messages: readonly StudentText[], n: number): StudentText[] {
  return messages.slice(-n).filter((m) => isOwnWords(m.text));
}

const HEBREW_PREFIX = /^[והבלמשכ]/u;
const ARABIC_PREFIX = /^(?:وال|بال|فال|كال|لل|ال|و|ب|ل|ف|ك)/u;
const HEBREW = /^[֐-׿]+$/u;
const ARABIC = /^[؀-ۿ]+$/u;

// Function words that carry no content (ignored when measuring overlap).
const STOP_LIST = [
  "של",
  "את",
  "על",
  "עם",
  "זה",
  "זו",
  "גם",
  "או",
  "כי",
  "אם",
  "אז",
  "יש",
  "הוא",
  "היא",
  "הם",
  "הן",
  "אנחנו",
  "אני",
  "כמו",
  "רק",
  "עוד",
  "the",
  "a",
  "an",
  "of",
  "to",
  "and",
  "or",
  "for",
  "with",
  "in",
  "on",
  "that",
  "is",
  "are",
  "be",
  "it",
  "we",
  "our",
  "في",
  "من",
  "على",
  "عن",
  "مع",
  "أو",
];

const FINAL_LETTERS: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

/** Hebrew final letters as their regular form ("ישים" -> "ישימ"), so word starts compare. */
export function withoutFinals(text: string): string {
  return text.replace(/[ךםןףץ]/gu, (c) => FINAL_LETTERS[c] ?? c);
}

const STOP_WORDS = new Set(STOP_LIST.map(withoutFinals));

/** Lowercased words of the text (letters and digits only, Hebrew final letters normalised). */
export function words(text: string): string[] {
  return withoutFinals(text)
    .toLowerCase()
    .replace(/[֑-ׇً-ٟ]/gu, "") // Hebrew niqqud / Arabic harakat
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** One word without its one-letter prefixes (at most two, never below three letters). */
export function stem(word: string): string {
  return wordForms(word).at(-1) ?? word;
}

/** The word, then the word without one / two prefixes ("והסטודנטים", "הסטודנטים", "סטודנטים"). */
export function wordForms(word: string): string[] {
  const forms = [word];
  let w = word;
  if (HEBREW.test(w)) {
    for (let i = 0; i < 2 && w.length > 3 && HEBREW_PREFIX.test(w); i++) {
      w = w.slice(1);
      forms.push(w);
    }
  } else if (ARABIC.test(w)) {
    const match = w.match(ARABIC_PREFIX);
    if (match && w.length - match[0].length >= 3) forms.push(w.slice(match[0].length));
  }
  return forms;
}

/** Content words (lowercased, no function words, no single letters). */
export function contentWords(text: string): string[] {
  return words(text).filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !STOP_WORDS.has(stem(w)));
}

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

function close(a: string, b: string): boolean {
  if (a === b) return true;
  const shorter = Math.min(a.length, b.length);
  if (shorter < 3) return false;
  return commonPrefix(a, b) >= Math.max(3, shorter - 2);
}

/**
 * Same word up to a prefix and a small ending ("תזכורת" / "לתזכורות", "idea" / "ideas"):
 * some form of one is close to some form of the other.
 */
export function sameWord(a: string, b: string): boolean {
  const fb = wordForms(b);
  return wordForms(a).some((x) => fb.some((y) => close(x, y)));
}

/** Share (0..1) of `part`'s content words that also appear in `whole`. 0 when `part` has none. */
export function coverage(part: string, whole: string): number {
  const needles = contentWords(part);
  if (needles.length === 0) return 0;
  const hay = contentWords(whole);
  const found = needles.filter((n) => hay.some((h) => sameWord(n, h))).length;
  return found / needles.length;
}

/** Share of a text's words a match must find (tolerates small rewording). */
export const MATCH_THRESHOLD = 0.7;

/** `part` appears in `whole`: at least 70% of its content words are there. */
export function appearsIn(part: string, whole: string, threshold = MATCH_THRESHOLD): boolean {
  return coverage(part, whole) >= threshold;
}

/** Normalised form for duplicate checks. */
export function normalized(text: string): string {
  return contentWords(text).map(stem).join(" ");
}

/** Near-identical texts: each covers the other almost fully. */
export function sameText(a: string, b: string): boolean {
  if (normalized(a) === normalized(b)) return true;
  return coverage(a, b) >= 0.9 && coverage(b, a) >= 0.9;
}

/** The first name of a display name ("Dana Levi" -> "Dana"), or undefined. */
export function firstName(displayName: string | undefined): string | undefined {
  const first = displayName?.trim().split(/\s+/u)[0];
  return first ? first : undefined;
}
