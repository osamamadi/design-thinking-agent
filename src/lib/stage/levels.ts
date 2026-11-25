// Reading the team's own ratings out of a message (pure): which criterion got which level.
// Hebrew / English / Arabic. A level is taken only when it is clear: "בינוני-נמוך", "low to
// medium", "לא גבוה" are AMBIGUOUS and never guessed. "גבוה מאוד" is high.
import type { IdeaItem, Level } from "@/lib/types";
import { coverage, withoutFinals, words } from "./text-match";

export const CRITERIA = [
  "desirability",
  "feasibility",
  "viability",
  "innovation",
  "complexity",
] as const;
export type Criterion = (typeof CRITERIA)[number];
export type StatedLevel = Level | "ambiguous";
export type StatedLevels = Partial<Record<Criterion, StatedLevel>>;

const LEVEL_WORDS: Record<Level, readonly string[]> = {
  low: ["נמוך", "נמוכה", "נמוכים", "נמוכות", "low", "منخفض", "منخفضة", "ضعيف", "ضعيفة"],
  medium: [
    "בינוני",
    "בינונית",
    "בינוניים",
    "בינוניות",
    "medium",
    "moderate",
    "mid",
    "متوسط",
    "متوسطة",
  ],
  high: ["גבוה", "גבוהה", "גבוהים", "גבוהות", "high", "عالي", "عالية", "عال", "مرتفع", "مرتفعة"],
};

// Word starts (after optional one-letter prefixes) that name a criterion.
const CRITERION_STARTS: Record<Criterion, readonly string[]> = {
  desirability: ["רצוי", "רצייה", "מבוקש", "אטרקטיב", "desirab", "مرغوب", "رغب"],
  feasibility: ["ישים", "feasib", "تنفيذ", "إمكاني"],
  viability: ["כדאי", "קיימא", "viab", "جدوى", "استدام"],
  innovation: ["חדשנ", "מקורי", "innovat", "novel", "original", "ابتكار", "مبتكر"],
  complexity: ["מורכב", "סיבוכ", "complex", "تعقيد", "معقد"],
};

const NEGATIONS = new Set(["לא", "not", "ليس", "غير"]);
const NUMBER_WORDS = new Set(["מספר", "number", "no", "رقم"]);

const normal = (list: readonly string[]) => list.map(withoutFinals);
const LEVEL_FORMS: Record<Level, readonly string[]> = {
  low: normal(LEVEL_WORDS.low),
  medium: normal(LEVEL_WORDS.medium),
  high: normal(LEVEL_WORDS.high),
};
const CRITERION_FORMS: Record<Criterion, readonly string[]> = {
  desirability: normal(CRITERION_STARTS.desirability),
  feasibility: normal(CRITERION_STARTS.feasibility),
  viability: normal(CRITERION_STARTS.viability),
  innovation: normal(CRITERION_STARTS.innovation),
  complexity: normal(CRITERION_STARTS.complexity),
};
const IDEA_WORDS = new Set(normal(["רעיון", "הרעיון", "idea", "فكرة", "الفكرة"]));

/** The word and its forms without one or two Hebrew prefixes / an Arabic prefix. */
function forms(word: string): string[] {
  const out = [word];
  let w = word;
  for (let i = 0; i < 2 && w.length > 3 && /^[והבלכש]/u.test(w); i++) {
    w = w.slice(1);
    out.push(w);
  }
  const arabic = word.match(/^(?:وال|بال|ال|و)/u);
  if (arabic && word.length - arabic[0].length >= 3) out.push(word.slice(arabic[0].length));
  return out;
}

export function levelOf(word: string): Level | null {
  const all = forms(word);
  for (const level of ["low", "medium", "high"] as const) {
    if (all.some((f) => LEVEL_FORMS[level].includes(f))) return level;
  }
  return null;
}

export function criterionOf(word: string): Criterion | null {
  const all = forms(word);
  for (const c of CRITERIA) {
    if (all.some((f) => CRITERION_FORMS[c].some((s) => f.startsWith(s)))) return c;
  }
  return null;
}

/** The message names at least one level word (low / medium / high or a clear equivalent). */
export function containsLevelWord(text: string): boolean {
  return words(text).some((w) => levelOf(w) !== null);
}

type Token =
  | { kind: "level"; at: number; level: StatedLevel }
  | { kind: "criterion"; at: number; criterion: Criterion };

/** Level and criterion tokens of one sentence, with ambiguous levels already marked. */
function tokensOf(sentence: string): Token[] {
  const ws = words(sentence);
  const tokens: Token[] = [];
  ws.forEach((w, at) => {
    const criterion = criterionOf(w);
    if (criterion) {
      tokens.push({ kind: "criterion", at, criterion });
      return;
    }
    const level = levelOf(w);
    if (!level) return;
    const negated = at > 0 && NEGATIONS.has(ws[at - 1]);
    tokens.push({ kind: "level", at, level: negated ? "ambiguous" : level });
  });
  // Two levels close together with no criterion between them: "בינוני-נמוך", "low to medium".
  for (let i = 1; i < tokens.length; i++) {
    const a = tokens[i - 1];
    const b = tokens[i];
    if (a.kind === "level" && b.kind === "level" && b.at - a.at <= 2) {
      a.level = "ambiguous";
      b.level = "ambiguous";
    }
  }
  return tokens;
}

/**
 * Pairs each criterion with the level next to it in one clause. Hebrew / Arabic put the level
 * after the criterion ("ישימות גבוהה", "الجدوى عالية"; up to 3 words between), English usually
 * before it ("high feasibility"): a clause that STARTS with a level is read level-first.
 */
function pairsIn(clause: string): StatedLevels {
  const tokens = tokensOf(clause);
  const out: StatedLevels = {};
  const used = new Set<number>();
  const criterionFirst = (t: Token, next: Token | undefined) =>
    t.kind === "criterion" && next?.kind === "level" && next.at - t.at <= 4
      ? { criterion: t.criterion, level: next.level }
      : null;
  const levelFirst = (t: Token, next: Token | undefined) =>
    t.kind === "level" && next?.kind === "criterion" && next.at - t.at <= 2
      ? { criterion: next.criterion, level: t.level }
      : null;
  const passes =
    tokens[0]?.kind === "level" ? [levelFirst, criterionFirst] : [criterionFirst, levelFirst];
  for (const pair of passes) {
    tokens.forEach((t, i) => {
      if (used.has(i) || used.has(i + 1)) return;
      const found = pair(t, tokens[i + 1]);
      if (!found || out[found.criterion]) return;
      out[found.criterion] = found.level;
      used.add(i).add(i + 1);
    });
  }
  return out;
}

/** Criterion -> level pairs of one sentence (clauses split at commas). */
export function statedLevelsIn(sentence: string): StatedLevels {
  return sentence
    .split(/[,،]/u)
    .reduce<StatedLevels>((all, clause) => ({ ...all, ...pairsIn(clause) }), {});
}

/** Ideas a sentence names: by id ("i3"), by number ("רעיון 3", "idea #3") or by its words. */
export function ideasNamedIn(sentence: string, ideas: readonly IdeaItem[]): string[] {
  const ws = words(sentence);
  const ids = new Set(ideas.map((i) => i.id));
  const explicit = new Set<string>();
  ws.forEach((w, at) => {
    if (ids.has(w)) explicit.add(w);
    if (!/^\d+$/u.test(w)) return;
    const before = NUMBER_WORDS.has(ws[at - 1] ?? "") ? ws[at - 2] : ws[at - 1];
    if (before && IDEA_WORDS.has(before) && ids.has(`i${w}`)) explicit.add(`i${w}`);
  });
  if (explicit.size > 0) return [...explicit];
  return ideas.filter((idea) => coverage(idea.text, sentence) >= 0.6).map((i) => i.id);
}

const SENTENCES = /[.!?؟;\n]+/u;

/**
 * What the team stated per idea in one message. Each sentence belongs to the idea it names
 * (exactly one); a sentence that names none continues the previous idea.
 */
export function statedRatingsIn(
  text: string,
  ideas: readonly IdeaItem[],
): Map<string, StatedLevels> {
  const out = new Map<string, StatedLevels>();
  let current: string | null = null;
  for (const sentence of text.split(SENTENCES)) {
    const named = ideasNamedIn(sentence, ideas);
    if (named.length === 1) current = named[0];
    else if (named.length > 1) current = null;
    if (!current) continue;
    const levels = statedLevelsIn(sentence);
    if (Object.keys(levels).length > 0) out.set(current, { ...out.get(current), ...levels });
  }
  return out;
}
