// Phase 1 placeholder rules. Phase 2 replaces XP with reflection quality and adds stage badges.
// Pure functions: the server applies them inside a transaction after a turn.
import type { BadgeId, UserProfile } from "@/lib/types";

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
