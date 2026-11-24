import { describe, expect, it } from "vitest";
import { countWords, newlyUnlockedBadges, nextConversationXp, xpForMessage } from "./rules";

describe("XP placeholder rule", () => {
  const twelveWords = "אחת שתיים שלוש ארבע חמש שש שבע שמונה תשע עשר אחת-עשרה שתים-עשרה";

  it("counts words (Hebrew, English, ignores punctuation-only tokens)", () => {
    expect(countWords("hello   world")).toBe(2);
    expect(countWords("שלום , עולם !")).toBe(2);
    expect(countWords("")).toBe(0);
  });

  it("gives 10 XP for 12+ words and 3 XP otherwise", () => {
    expect(countWords(twelveWords)).toBe(12);
    expect(xpForMessage(twelveWords)).toBe(10);
    expect(xpForMessage("קצר מדי")).toBe(3);
  });

  it("caps conversation XP at 100", () => {
    expect(nextConversationXp(0, "short")).toBe(3);
    expect(nextConversationXp(95, twelveWords)).toBe(100);
    expect(nextConversationXp(100, "short")).toBe(100);
    expect(nextConversationXp(250, "short")).toBe(100);
  });
});

describe("badge rules", () => {
  it("unlocks first-answer on the first student message", () => {
    expect(newlyUnlockedBadges(1, {})).toEqual(["first-answer"]);
  });

  it("does not unlock a badge twice", () => {
    expect(newlyUnlockedBadges(2, { "first-answer": { unlockedAt: 1 } })).toEqual([]);
  });

  it("unlocks ten-messages at 10 student messages", () => {
    expect(newlyUnlockedBadges(9, { "first-answer": { unlockedAt: 1 } })).toEqual([]);
    expect(newlyUnlockedBadges(10, { "first-answer": { unlockedAt: 1 } })).toEqual([
      "ten-messages",
    ]);
  });

  it("unlocks both if both thresholds were crossed and nothing is unlocked yet", () => {
    expect(newlyUnlockedBadges(12, {})).toEqual(["first-answer", "ten-messages"]);
  });

  it("never unlocks stage badges in this phase", () => {
    expect(newlyUnlockedBadges(1000, {})).not.toContain("empathy-explorer");
    expect(newlyUnlockedBadges(1000, {})).not.toContain("idea-storm");
  });
});
