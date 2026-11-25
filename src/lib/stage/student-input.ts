// What counts as the students' OWN words (pure heuristics, no model involved).
// A shortcut request ("write me a persona") or a pasted text is never an answer to a question,
// never a persona the team wrote, and never proof that the team has a source of information.

export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

/** A reply to a question needs at least this many words to count as an answer. */
export const MIN_ANSWER_WORDS = 4;
/** A persona the students wrote needs at least this many words in one message. */
export const MIN_PERSONA_WORDS = 30;
/** `update_artifact(persona)` looks at this many of the latest student messages. */
export const PERSONA_WINDOW = 3;

// "write me / give me / make us ..." in Hebrew, Arabic and English. Unicode-aware boundaries,
// because \b does not work for Hebrew.
const ASK_VERB =
  "(?:תכתוב|תכתבי|תכתבו|כתוב|כתבי|כתבו|תן|תני|תנו|תיצור|תיצרי|צור|צרי|צרו|תעשה|תעשי|תעשו|עשה|תכין|תכיני|תכינו|הכן|תמציא|תמציאי|תציע|תציעי|תנסח|תנסחי|תסכם|תסכמי|תבנה|תבני|write|give|create|generate|make|draft|اكتب|اكتبي|اعطني|أعطني|أعطينا|اعطينا|اصنع)";
const ASK_FOR = "(?:לי|לנו|בשבילי|בשבילנו|me|us|for me|for us|لي|لنا)";
const SHORTCUT = new RegExp(`(?<![\\p{L}\\p{N}])${ASK_VERB}\\s+${ASK_FOR}(?![\\p{L}\\p{N}])`, "iu");

/** The student asks the companion to produce the work ("תכתוב לי פרסונה", "give me ideas"). */
export function isShortcutRequest(text: string): boolean {
  return SHORTCUT.test(text);
}

const LIST_LINE = /^\s*(?:\d{1,2}[.)]|[-*•‣◦▪])\s+/u;
// Typical assignment / instruction wording (a pasted brief, not a student's own sentence).
const ASSIGNMENT_CUES =
  /(?:^\s*שלב\s*\d|מטרת השלב|על כל צוות|יש להגיש|יש לבנות|יש להכין|הוראות הגשה|stage\s*\d\s*[–-]|assignment|deliverables?)/imu;

/** The text looks pasted: very long, a list or several paragraphs, or assignment wording. */
export function looksPasted(text: string): boolean {
  const words = wordCount(text);
  const lines = text.split(/\r?\n/u).filter((line) => line.trim());
  if (words >= 150) return true;
  if (lines.filter((line) => LIST_LINE.test(line)).length >= 2) return true;
  if (lines.length >= 3 && words >= 40) return true;
  return words >= 12 && ASSIGNMENT_CUES.test(text);
}

/** Words typed by the students themselves: not a shortcut request and not a pasted text. */
export function isOwnWords(text: string): boolean {
  return !isShortcutRequest(text) && !looksPasted(text);
}

/** A persona-like text the students wrote: one message of their own words with 30+ words. */
export function isWrittenPersonaText(text: string): boolean {
  return isOwnWords(text) && wordCount(text) >= MIN_PERSONA_WORDS;
}

/** Within the last 3 student messages (oldest first, the current one last), one is such a text. */
export function studentWrotePersona(recentStudentTexts: readonly string[]): boolean {
  return recentStudentTexts.slice(-PERSONA_WINDOW).some(isWrittenPersonaText);
}

// Words that say where information comes from (substrings, so Hebrew prefixes match).
const SOURCE_KEYWORDS = [
  "ראיון",
  "ראיונות",
  "ראיינ",
  "מרואיינ",
  "תצפית",
  "תצפיות",
  "צפינו",
  "צפיתי",
  "נתונים",
  "דאטה",
  "סקר",
  "שאלון",
  "שאלונים",
  "דיברנו עם",
  "דיברתי עם",
  "שוחחנו",
  "שוחחתי",
  "מקבוצת מיקוד",
  "קבוצת מיקוד",
  "مقابلة",
  "مقابلات",
  "ملاحظة",
  "استبيان",
  "بيانات",
  "تحدثنا مع",
  "interview",
  "observ",
  "survey",
  "questionnaire",
  "focus group",
  " data ",
];

/** The student's own words name where their information comes from. */
export function mentionsSource(text: string): boolean {
  if (!isOwnWords(text)) return false;
  const lower = ` ${text.toLowerCase()} `;
  return SOURCE_KEYWORDS.some((word) => lower.includes(word));
}

/** Any of the given student messages names a source of information. */
export function studentGaveSource(recentStudentTexts: readonly string[]): boolean {
  return recentStudentTexts.some(mentionsSource);
}
