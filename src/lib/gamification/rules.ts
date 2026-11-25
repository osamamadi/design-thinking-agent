// XP placeholder rules and badge rules. Message badges count the student's messages; artifact
// badges reward the team's thinking (what it saved), not volume, and unlock for each member on
// their next turn once the project has it (no leaderboards, no per-message race).
// Pure functions: the server applies them inside a transaction after a turn.
import { enoughIdeas } from "@/lib/stage/ideate-guards";
import type { BadgeId, Project, UserProfile } from "@/lib/types";

export const XP_LONG_MESSAGE = 10;
export const XP_SHORT_MESSAGE = 3;
export const XP_LONG_MESSAGE_MIN_WORDS = 12;
export const XP_CAP_PER_CONVERSATION = 100;

/** Student-message thresholds for the badges that have a rule in this phase. */
export const BADGE_THRESHOLDS: Partial<Record<BadgeId, number>> = {
  "first-answer": 1,
  "ten-messages": 10,
};

export function countWords(text: string): number {
  return text.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** XP for one student message: 10 if it has at least 12 words, else 3. */
export function xpForMessage(text: string): number {
  return countWords(text) >= XP_LONG_MESSAGE_MIN_WORDS ? XP_LONG_MESSAGE : XP_SHORT_MESSAGE;
}

/** Conversation XP after adding one student message, capped at 100. */
export function nextConversationXp(currentXp: number, text: string): number {
  const base = Math.max(0, Math.min(currentXp, XP_CAP_PER_CONVERSATION));
  return Math.min(XP_CAP_PER_CONVERSATION, base + xpForMessage(text));
}

/** Badges that become unlocked at `studentMessages` and are not unlocked yet. */
export function newlyUnlockedBadges(
  studentMessages: number,
  unlocked: UserProfile["badges"],
): BadgeId[] {
  const result: BadgeId[] = [];
  for (const [id, threshold] of Object.entries(BADGE_THRESHOLDS) as [BadgeId, number][]) {
    if (studentMessages >= threshold && !unlocked[id]) result.push(id);
  }
  return result;
}

/** Badges earned by the team's saved work (docs/phase-4-contract.md "Gamification"). */
export const ARTIFACT_BADGE_RULES: Partial<
  Record<BadgeId, (project: Pick<Project, "artifacts" | "evidence">) => boolean>
> = {
  "empathy-explorer": (p) => Boolean(p.artifacts.persona?.content.trim()) && p.evidence !== null,
  "problem-defined": (p) => Boolean(p.artifacts.problem?.hmw.trim()),
  "idea-storm": (p) => enoughIdeas(p.artifacts.ideas),
  "reasoned-decision": (p) => Boolean(p.artifacts.chosenIdea?.justification.trim()),
};

/** Artifact badges the project now earns that this student has not unlocked yet. */
export function newlyUnlockedArtifactBadges(
  project: Pick<Project, "artifacts" | "evidence">,
  unlocked: UserProfile["badges"],
): BadgeId[] {
  const result: BadgeId[] = [];
  for (const [id, rule] of Object.entries(ARTIFACT_BADGE_RULES) as [
    BadgeId,
    (p: Pick<Project, "artifacts" | "evidence">) => boolean,
  ][]) {
    if (!unlocked[id] && rule(project)) result.push(id);
  }
  return result;
}
