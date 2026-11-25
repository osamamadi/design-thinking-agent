// Ideate-Convergent guards (pure): the TEAM rates first and the model only records the levels the
// team stated; the chosen idea needs the team's own justification. Never guessed.
import type { Artifacts, IdeaItem, IdeaRating, Level } from "@/lib/types";
import { CRITERIA, containsLevelWord, statedRatingsIn, type StatedLevels } from "./levels";
import { wordCount } from "./student-input";
import { coverage, recentOwn, type StudentText } from "./text-match";

/** Ratings and the justification look at this many of the latest student messages. */
export const RATING_WINDOW = 3;
/** The student message the justification comes from needs at least this many words. */
export const MIN_JUSTIFICATION_WORDS = 20;
/** The saved justification itself (it may trim the message, not shrink it to a slogan). */
export const MIN_SAVED_JUSTIFICATION_WORDS = 12;
/** Share of the saved justification's words that must be in that one student message. */
export const JUSTIFICATION_MATCH = 0.8;
/** Convergent -> Prototype: at least this many rated ideas (and a justified choice). */
export const MIN_RATED_IDEAS = 3;

export type RatingLevels = Omit<IdeaRating, "ideaId" | "ratedBy">;

/** What the team stated for each idea in its last 3 messages (a later message wins). */
export function teamStatedRatings(
  messages: readonly StudentText[],
  ideas: readonly IdeaItem[],
): Map<string, StatedLevels> {
  const out = new Map<string, StatedLevels>();
  for (const m of recentOwn(messages, RATING_WINDOW)) {
    for (const [id, levels] of statedRatingsIn(m.text, ideas)) {
      out.set(id, { ...out.get(id), ...levels });
    }
  }
  return out;
}

export type RatingCheck = { ok: true; rating: IdeaRating } | { ok: false; reason: string };

/**
 * Accepts a rating only for an existing idea the team rated in its own recent words. Every
 * criterion must be what the team said (now, or in the idea's saved rating); a level the team
 * did not state, stated ambiguously, or that the model changed rejects the whole call.
 */
export function checkRating(
  ideaId: string,
  levels: RatingLevels,
  messages: readonly StudentText[],
  artifacts: Pick<Artifacts, "ideas" | "ratings">,
): RatingCheck {
  const ideas = artifacts.ideas?.items ?? [];
  if (!ideas.some((i) => i.id === ideaId)) return { ok: false, reason: "unknown idea" };
  const own = recentOwn(messages, RATING_WINDOW);
  if (!own.some((m) => containsLevelWord(m.text))) {
    return {
      ok: false,
      reason: "the team has not rated anything yet (the companion never rates first)",
    };
  }
  const stated = teamStatedRatings(messages, ideas).get(ideaId);
  if (!stated) return { ok: false, reason: "the team did not rate this idea in its own words" };
  const saved = artifacts.ratings?.items.find((r) => r.ideaId === ideaId);
  const rating: Partial<Record<(typeof CRITERIA)[number], Level>> = {};
  for (const c of CRITERIA) {
    const said = stated[c];
    if (said === "ambiguous") return { ok: false, reason: `ambiguous ${c} level` };
    if (said) {
      if (levels[c] !== said) return { ok: false, reason: `${c} differs from what the team said` };
      rating[c] = said;
    } else if (saved && saved[c] === levels[c]) {
      rating[c] = saved[c];
    } else {
      return { ok: false, reason: `the team did not rate ${c}` };
    }
  }
  return { ok: true, rating: { ideaId, ...(rating as RatingLevels), ratedBy: "team" } };
}

/** Upserts one idea's rating (re-rating replaces it), keeping the board order. */
export function upsertRating(items: readonly IdeaRating[], rating: IdeaRating): IdeaRating[] {
  const index = items.findIndex((r) => r.ideaId === rating.ideaId);
  if (index < 0) return [...items, rating];
  return items.map((r, i) => (i === index ? rating : r));
}

/** Null when the choice may be saved, else the reason. */
export function checkChosenIdea(
  ideaId: string,
  justification: string,
  messages: readonly StudentText[],
  ideas: readonly IdeaItem[],
): string | null {
  if (!ideas.some((i) => i.id === ideaId)) return "unknown idea";
  if (wordCount(justification) < MIN_SAVED_JUSTIFICATION_WORDS) return "justification too short";
  const source = recentOwn(messages, RATING_WINDOW).some(
    (m) =>
      wordCount(m.text) >= MIN_JUSTIFICATION_WORDS &&
      coverage(justification, m.text) >= JUSTIFICATION_MATCH,
  );
  if (!source) {
    return `the justification is not from a student message of ${MIN_JUSTIFICATION_WORDS}+ words`;
  }
  return null;
}

/** At least 3 rated ideas and a chosen idea with a justification. */
export function convergentDone(artifacts: Pick<Artifacts, "ratings" | "chosenIdea">): boolean {
  return (
    (artifacts.ratings?.items.length ?? 0) >= MIN_RATED_IDEAS &&
    Boolean(artifacts.chosenIdea?.justification.trim())
  );
}
