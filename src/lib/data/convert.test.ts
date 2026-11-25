import { describe, expect, it } from "vitest";
import { toConversation } from "./convert";
import { newConversationDoc } from "./conversations";

describe("toConversation", () => {
  it("fills the stage defaults for an old (Phase 1) document", () => {
    const old = {
      title: "t",
      createdAt: 100,
      updatedAt: 200,
      messageCount: 4,
      stage: "empathy",
      completedStages: [],
      xp: 6,
    };
    expect(toConversation("c1", old)).toEqual({
      id: "c1",
      title: "t",
      createdAt: 100,
      updatedAt: 200,
      messageCount: 4,
      stage: "empathy",
      stageEnteredAt: 100,
      stageHistory: [],
      completedStages: [],
      questionsAnsweredInStage: 0,
      messagesInStage: 0,
      artifacts: {},
      evidence: null,
      pendingTransition: null,
      shortcutRequests: 0,
      xp: 6,
    });
  });

  it("reads the stage fields and drops malformed entries", () => {
    const conv = toConversation("c1", {
      createdAt: 100,
      stage: "define",
      stageEnteredAt: { toMillis: () => 300 },
      stageHistory: [
        { from: "empathy", to: "define", at: 300, initiatedBy: "agent", messagesInStage: 12 },
        { from: "nowhere", to: "define", at: 1 },
        "junk",
      ],
      completedStages: ["empathy", "bogus"],
      questionsAnsweredInStage: 3,
      messagesInStage: 6,
      artifacts: { persona: { content: "Noa", updatedAt: { toMillis: () => 250 } }, other: 1 },
      pendingTransition: { to: "ideate-divergent", reason: "ready", suggestedAt: 400 },
      shortcutRequests: 2,
    });
    expect(conv).toMatchObject({
      stage: "define",
      stageEnteredAt: 300,
      stageHistory: [
        { from: "empathy", to: "define", at: 300, initiatedBy: "agent", messagesInStage: 12 },
      ],
      completedStages: ["empathy"],
      questionsAnsweredInStage: 3,
      messagesInStage: 6,
      artifacts: { persona: { content: "Noa", updatedAt: 250 } },
      pendingTransition: { to: "ideate-divergent", reason: "ready", suggestedAt: 400 },
      shortcutRequests: 2,
    });
    expect(
      toConversation("c1", { pendingTransition: { to: "mars" } }).pendingTransition,
    ).toBeNull();
  });

  it("a new conversation starts at empathy with empty stage state", () => {
    expect(toConversation("c1", newConversationDoc("hello", 50))).toMatchObject({
      stage: "empathy",
      stageEnteredAt: 50,
      stageHistory: [],
      completedStages: [],
      questionsAnsweredInStage: 0,
      messagesInStage: 0,
      artifacts: {},
      pendingTransition: null,
      shortcutRequests: 0,
    });
  });
});
