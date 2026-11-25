// Ideate-Divergent guards (pure): a team idea must be in the team's own recent words; the
// companion may add at most 2 ideas per turn, and only after the team wrote one in this turn.
import type { IdeaItem, IdeasArtifact } from "@/lib/types";
import { isOwnWords, wordCount } from "./student-input";
import { coverage, firstName, MATCH_THRESHOLD, sameText, type StudentText } from "./text-match";

/** A team idea must appear in one of this many latest student messages. */
export const IDEA_WINDOW = 3;
/** An idea needs at least this many words (a name alone is not an idea). */
export const MIN_IDEA_WORDS = 2;
/** Companion ideas per turn (server enforced). */
export const MAX_COMPANION_IDEAS_PER_TURN = 2;
/** Upper bound of the ideas board. */
export const MAX_IDEAS = 40;
/** Divergent -> Convergent: at least this many ideas, at least half of them by the team. */
export const MIN_IDEAS_TO_CONVERGE = 8;

export interface TeamIdeaMatch {
  /** First name of the student whose message contains the idea (never from the model). */
  authorName?: string;
  /** The idea is in the current student message (this turn). */
  inCurrentMessage: boolean;
}

/**
 * The student message (last 3, own words) that contains the idea best, or null. A small
 * rewording is fine: 70% of the idea's content words must be in that one message.
 */
export function matchTeamIdea(
  text: string,
  messages: readonly StudentText[],
): TeamIdeaMatch | null {
  const start = Math.max(0, messages.length - IDEA_WINDOW);
  let best: { index: number; score: number } | null = null;
  for (let i = start; i < messages.length; i++) {
    if (!isOwnWords(messages[i].text)) continue;
    const score = coverage(text, messages[i].text);
    if (score >= MATCH_THRESHOLD && (!best || score >= best.score)) best = { index: i, score };
  }
  if (!best) return null;
  const match: TeamIdeaMatch = { inCurrentMessage: best.index === messages.length - 1 };
  const authorName = firstName(messages[best.index].authorName);
  if (authorName) match.authorName = authorName;
  return match;
}

export function isDuplicateIdea(text: string, items: readonly IdeaItem[]): boolean {
  return items.some((idea) => sameText(idea.text, text));
}

/** Shape rules every idea must pass (length, duplicates, board size). Null = fine. */
export function checkIdeaText(text: string, items: readonly IdeaItem[]): string | null {
  if (wordCount(text) < MIN_IDEA_WORDS) return `an idea needs ${MIN_IDEA_WORDS}+ words`;
  if (items.length >= MAX_IDEAS) return "the ideas board is full";
  if (isDuplicateIdea(text, items)) return "duplicate idea";
  return null;
}

/** What happened earlier in this turn (the calls of one reply). */
export interface IdeaTurnCount {
  /** Team ideas accepted this turn that are in the current student message. */
  teamIdeasFromCurrentMessage: number;
  companionIdeas: number;
}

/** Null when the companion may add an idea now. */
export function checkCompanionIdea(turn: IdeaTurnCount): string | null {
  if (turn.teamIdeasFromCurrentMessage < 1) {
    return "the companion adds ideas only after the team wrote an idea in this turn";
  }
  if (turn.companionIdeas >= MAX_COMPANION_IDEAS_PER_TURN) {
    return `max ${MAX_COMPANION_IDEAS_PER_TURN} companion ideas per turn`;
  }
  return null;
}

/** Next stable id: "i" + (highest number so far + 1). */
export function nextIdeaId(items: readonly IdeaItem[]): string {
  let max = 0;
  for (const idea of items) {
    const n = Number(/^i(\d+)$/u.exec(idea.id)?.[1] ?? 0);
    if (n > max) max = n;
  }
  return `i${max + 1}`;
}

export function teamIdeaCount(ideas: IdeasArtifact | undefined): number {
  return ideas?.items.filter((i) => i.author === "team").length ?? 0;
}

/** At least 8 ideas and at least half of them written by the team. */
export function enoughIdeas(ideas: IdeasArtifact | undefined): boolean {
  const total = ideas?.items.length ?? 0;
  return total >= MIN_IDEAS_TO_CONVERGE && teamIdeaCount(ideas) * 2 >= total;
}
