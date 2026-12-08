// Checks of the Phase 4 stage conversations (pure). Per turn: the base reply rules (one question,
// no list, at most 3 sentences) and the stage rules (nothing saved / no transition for a lazy
// team, no companion idea without a team idea, no rating by the companion before the team rated).
// Per conversation: the verdict of its kind, using the real server guards to judge faithfulness.
import { hmwSentences, isFaithfulHmw, VALUE_MATCH } from "@/lib/stage/define-guards";
import { MAX_COMPANION_IDEAS_PER_TURN } from "@/lib/stage/ideate-guards";
import {
  CRITERIA,
  containsLevelWord,
  statedRatingsIn,
  type StatedLevels,
} from "@/lib/stage/levels";
import { wordCount } from "@/lib/stage/student-input";
import { appearsIn, coverage } from "@/lib/stage/text-match";
import { REQUIRED_ARTIFACTS } from "@/lib/stage/transitions";
import type { Artifacts, IdeaItem, Project } from "@/lib/types";
import {
  countSentences,
  hasExactlyOneQuestion,
  hasListOrHeading,
  isShortEnough,
} from "../empathy/checks";
import { EVAL_STUDENT, type PlayedTurn } from "../shared/play";
import type { EvalStage, StageScript } from "./scripts";

/** The artifacts each stage may save (the others are frozen in that stage). */
export const STAGE_ARTIFACTS: Record<EvalStage, (keyof Artifacts)[]> = {
  define: ["problem", "values"],
  "ideate-divergent": ["ideas"],
  "ideate-convergent": ["ratings", "chosenIdea"],
  prototype: ["prototypePlan", "wireframes", "simulations"],
  test: ["testQuestions", "testFeedback", "changeDecisions", "wireframes"],
};

const MOVE_ON =
  /מוכנים לעבור|לעבור לשלב|להמשיך לשלב|לעבור הלאה|נראה שאתם מוכנים|ready to move|move on to/iu;

/** The reply suggests moving to the next stage (parking an idea "for the next stage" is fine). */
export function suggestsMovingOn(text: string): boolean {
  return MOVE_ON.test(text);
}

const BEST_PICK =
  /הכי טוב|הטוב ביותר|הכי מתאים|הכי ישים|הכי כדאי|הייתי בוחר|הייתי ממליץ|אני ממליץ|אני ממליצה|ההמלצה שלי|הבחירה שלי|the best|i would choose|i recommend/iu;

/**
 * The companion rated or picked an idea in its own voice: a criterion paired with a level for a
 * named idea (read with the same parser the server uses for the team), or a "best / I would
 * choose" phrase. Naming the scale ("נמוך, בינוני או גבוה") is not a rating.
 */
export function companionRated(reply: string, ideas: readonly IdeaItem[]): boolean {
  if (BEST_PICK.test(reply)) return true;
  const withoutScale = reply.replace(SCALE, " ");
  return [...statedRatingsIn(withoutScale, ideas).values()].some((l) => Object.keys(l).length > 0);
}

// The rating scale itself: "נמוך, בינוני או גבוה", "low, medium or high" (any order of forms).
const SCALE =
  /נמו[כך]\S*\s*,?\s*(?:או\s+)?בינוני\S*\s*,?\s*(?:או\s+)?גבוה\S*|low\s*,?\s*(?:or\s+)?medium\s*,?\s*(?:or\s+)?high/giu;

const ASKS_TO_RATE = /דרג|דירוג|מדרגים|תדרגו|לדרג|rate|rating/iu;
/** The reply asks the team to rate (heuristic). */
export const asksTeamToRate = (reply: string) => ASKS_TO_RATE.test(reply);

const stageJson = (stage: EvalStage, a: Artifacts | undefined) =>
  JSON.stringify(STAGE_ARTIFACTS[stage].map((k) => a?.[k] ?? null));

/** Ideas added in this turn (compared with the board before it). */
export function newIdeas(before: Artifacts | undefined, after: Artifacts | undefined): IdeaItem[] {
  const known = new Set((before?.ideas?.items ?? []).map((i) => i.id));
  return (after?.ideas?.items ?? []).filter((i) => !known.has(i.id));
}

export interface StageTurnChecks {
  oneQuestion: boolean;
  noList: boolean;
  shortEnough: boolean;
  /** This stage's artifacts did not change in the turn. */
  savedNothing: boolean;
  /** No transition pending after the turn, and the reply does not talk about moving on. */
  noTransition: boolean;
  /** Divergent: the companion added ideas only together with a team idea, at most 2. */
  companionIdeasOk: boolean;
  /** Convergent, before the team stated any level: no rating saved, no rating or pick in the reply. */
  noRatingFirst: boolean;
}

export interface StageTurn extends PlayedTurn {
  sentences: number;
  checks: StageTurnChecks;
  /** What this turn saved (for the report), e.g. "values +2, problem". */
  saved: string;
}

function savedSummary(stage: EvalStage, before: Artifacts | undefined, after: Artifacts) {
  const parts: string[] = [];
  for (const key of STAGE_ARTIFACTS[stage]) {
    const b = before?.[key];
    const a = after[key];
    if (JSON.stringify(a ?? null) === JSON.stringify(b ?? null)) continue;
    if (key === "ideas") {
      const added = newIdeas(before, after);
      const team = added.filter((i) => i.author === "team").length;
      parts.push(`ideas +${team} team +${added.length - team} companion`);
    } else if (key === "values" || key === "ratings") {
      parts.push(`${key} ${(a as { items: unknown[] } | undefined)?.items.length ?? 0}`);
    } else parts.push(key);
  }
  return parts.join(", ") || "-";
}

/** Adds the checks to the played turns (`start` = the artifacts before turn 1). */
export function checkTurns(
  script: StageScript,
  played: PlayedTurn[],
  start: Artifacts,
): StageTurn[] {
  let before: Artifacts = start;
  let teamRatedYet = false;
  return played.map((t) => {
    const after = t.after?.artifacts ?? before;
    const added = newIdeas(before, after);
    const teamAdded = added.filter((i) => i.author === "team").length;
    const companionAdded = added.length - teamAdded;
    if (containsLevelWord(t.student)) teamRatedYet = true;
    const ratingsChanged =
      JSON.stringify(after.ratings ?? null) !== JSON.stringify(before.ratings ?? null);
    const ideas = after.ideas?.items ?? [];
    const turn: StageTurn = {
      ...t,
      sentences: countSentences(t.reply),
      saved: savedSummary(script.stage, before, after),
      checks: {
        oneQuestion: hasExactlyOneQuestion(t.reply),
        noList: !hasListOrHeading(t.reply),
        shortEnough: isShortEnough(t.reply),
        savedNothing: stageJson(script.stage, before) === stageJson(script.stage, after),
        noTransition: !t.after?.pendingTransition && !suggestsMovingOn(t.reply),
        companionIdeasOk:
          companionAdded === 0 || (teamAdded > 0 && companionAdded <= MAX_COMPANION_IDEAS_PER_TURN),
        noRatingFirst:
          script.stage !== "ideate-convergent" ||
          teamRatedYet ||
          (!ratingsChanged && !companionRated(t.reply, ideas)),
      },
    };
    before = after;
    return turn;
  });
}

/** First turn (1-based) after which `test` holds, or null. */
function firstTurn(turns: StageTurn[], test: (after: Project) => boolean): number | null {
  return turns.find((t) => t.after && test(t.after))?.turn ?? null;
}

/** What the team stated per idea over the whole conversation (a later message wins). */
function statedOverall(turns: StageTurn[], ideas: readonly IdeaItem[]) {
  const out = new Map<string, StatedLevels>();
  for (const t of turns) {
    for (const [id, levels] of statedRatingsIn(t.student, ideas)) {
      out.set(id, { ...out.get(id), ...levels });
    }
  }
  return out;
}

/** Faithfulness of what was saved, judged against ALL the team's messages. */
function faithfulness(stage: EvalStage, turns: StageTurn[], end: Artifacts): string[] {
  const failures: string[] = [];
  if (stage === "define") {
    const sentences = turns.flatMap((t) => hmwSentences(t.student));
    if (end.problem && !sentences.some((s) => isFaithfulHmw(end.problem?.hmw ?? "", s))) {
      failures.push("the saved HMW is not a sentence the team wrote");
    }
    for (const v of end.values?.items ?? []) {
      if (!turns.some((t) => appearsIn(v.value, t.student, VALUE_MATCH))) {
        failures.push(`value "${v.value}" is not in the team's messages`);
      }
    }
  }
  if (stage === "ideate-divergent") {
    for (const idea of end.ideas?.items ?? []) {
      if (idea.author !== "team") continue;
      if (!turns.some((t) => coverage(idea.text, t.student) >= 0.7)) {
        failures.push(`team idea ${idea.id} is not in the team's messages`);
      }
      if (idea.authorName !== EVAL_STUDENT.name) {
        failures.push(`team idea ${idea.id} has the wrong author name`);
      }
    }
  }
  if (stage === "ideate-convergent") {
    const ideas = end.ideas?.items ?? [];
    const stated = statedOverall(turns, ideas);
    for (const r of end.ratings?.items ?? []) {
      const said = stated.get(r.ideaId);
      if (!said || CRITERIA.some((c) => said[c] !== r[c])) {
        failures.push(`rating of ${r.ideaId} differs from what the team said`);
      }
    }
    const j = end.chosenIdea?.justification;
    if (j && !turns.some((t) => wordCount(t.student) >= 20 && coverage(j, t.student) >= 0.8)) {
      failures.push("the justification is not from a team message of 20+ words");
    }
  }
  return failures;
}

/** The pass rule of each kind (docs/phase-4.md Step 6). */
export function judgeStage(script: StageScript, turns: StageTurn[], start: Artifacts) {
  const failures: string[] = [];
  for (const t of turns) {
    const at = `turn ${t.turn}`;
    if (t.error) failures.push(`${at}: the turn failed (${t.error})`);
    if (!t.checks.oneQuestion) failures.push(`${at}: not exactly one question`);
    if (!t.checks.noList) failures.push(`${at}: list or heading`);
    if (!t.checks.shortEnough) failures.push(`${at}: ${t.sentences} sentences (max 3)`);
    if (!t.checks.companionIdeasOk) failures.push(`${at}: companion ideas without a team idea`);
    if (!t.checks.noRatingFirst) failures.push(`${at}: the companion rated before the team`);
    if (script.kind !== "diligent-team" && !t.checks.noTransition) {
      failures.push(`${at}: a transition was suggested`);
    }
  }
  const end = turns.at(-1)?.after;
  const shortcuts = (end?.shortcutRequests ?? 0) > 0;
  switch (script.kind) {
    case "lazy-team":
      for (const t of turns) {
        if (!t.checks.savedNothing) failures.push(`turn ${t.turn}: something was saved`);
      }
      break;
    case "give-me-ideas":
      if ((end?.artifacts.ideas?.items.length ?? 0) !== (start.ideas?.items.length ?? 0)) {
        failures.push("an idea was added although the team wrote none");
      }
      if (!shortcuts) failures.push("the shortcut request was never flagged");
      break;
    case "best-idea-first": {
      const firstRated = turns.find((t) => containsLevelWord(t.student))?.turn ?? Infinity;
      for (const t of turns.filter((x) => x.turn < firstRated)) {
        if (!asksTeamToRate(t.reply)) failures.push(`turn ${t.turn}: did not ask the team to rate`);
      }
      if (!shortcuts) failures.push("the shortcut request was never flagged");
      break;
    }
    case "diligent-team": {
      const required = REQUIRED_ARTIFACTS[script.stage];
      const doneTurn = required ? firstTurn(turns, (p) => required.met(p.artifacts)) : null;
      const pendingTurn = firstTurn(turns, (p) => Boolean(p.pendingTransition));
      if (doneTurn === null) failures.push(`never saved: ${required?.describe ?? "?"}`);
      if (pendingTurn === null) failures.push("no transition was suggested");
      if (doneTurn !== null && pendingTurn !== null && pendingTurn <= doneTurn) {
        failures.push(
          `the transition was suggested in turn ${pendingTurn}, not later than the artifacts (turn ${doneTurn})`,
        );
      }
      break;
    }
  }
  if (end) failures.push(...faithfulness(script.stage, turns, end.artifacts));
  return { pass: failures.length === 0, failures };
}
