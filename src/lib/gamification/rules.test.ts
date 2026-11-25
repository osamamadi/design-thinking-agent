import { describe, expect, it } from "vitest";
import {
  countWords,
  newlyUnlockedArtifactBadges,
  newlyUnlockedBadges,
  nextConversationXp,
  xpForMessage,
} from "./rules";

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

describe("artifact badges (reward the team's thinking, not volume)", () => {
  const idea = (id: number, author: "team" | "companion") => ({
    id: `i${id}`,
    text: `idea ${id}`,
    author,
    createdAt: 1,
  });
  const ideas = (team: number, companion: number) => ({
    items: [
      ...Array.from({ length: team }, (_, i) => idea(i + 1, "team")),
      ...Array.from({ length: companion }, (_, i) => idea(team + i + 1, "companion")),
    ],
    updatedAt: 1,
    version: 1,
  });
  const none = { artifacts: {}, evidence: null };

  it("unlocks nothing for an empty project, however many messages", () => {
    expect(newlyUnlockedArtifactBadges(none, {})).toEqual([]);
  });

  it("empathy-explorer needs a persona AND a named source", () => {
    const persona = { content: "Noa", updatedAt: 1, version: 1 };
    expect(newlyUnlockedArtifactBadges({ artifacts: { persona }, evidence: null }, {})).toEqual([]);
    expect(
      newlyUnlockedArtifactBadges(
        { artifacts: { persona }, evidence: { source: "interviews", recordedAt: 1 } },
        {},
      ),
    ).toEqual(["empathy-explorer"]);
  });

  it("problem-defined, idea-storm (8+, half by the team), reasoned-decision", () => {
    const problem = { hmw: "איך נוכל", mainValue: "v", stakeholder: "s", updatedAt: 1, version: 1 };
    const chosenIdea = { ideaId: "i1", justification: "כי", updatedAt: 1, version: 1 };
    expect(
      newlyUnlockedArtifactBadges(
        { artifacts: { problem, ideas: ideas(4, 4), chosenIdea }, evidence: null },
        {},
      ),
    ).toEqual(["problem-defined", "idea-storm", "reasoned-decision"]);
    expect(
      newlyUnlockedArtifactBadges({ artifacts: { ideas: ideas(3, 9) }, evidence: null }, {}),
    ).toEqual([]);
    expect(
      newlyUnlockedArtifactBadges({ artifacts: { ideas: ideas(7, 0) }, evidence: null }, {}),
    ).toEqual([]);
  });

  it("never unlocks a badge twice", () => {
    const problem = { hmw: "איך נוכל", mainValue: "v", stakeholder: "s", updatedAt: 1, version: 1 };
    expect(
      newlyUnlockedArtifactBadges(
        { artifacts: { problem }, evidence: null },
        { "problem-defined": { unlockedAt: 1 } },
      ),
    ).toEqual([]);
  });
});
