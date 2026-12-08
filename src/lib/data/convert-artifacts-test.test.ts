import { describe, expect, it } from "vitest";
import { SAVED_PLAN, savedWireframes } from "@/lib/agent/prototype-fixtures";
import { toArtifacts } from "./convert-artifacts";

describe("toArtifacts: Prototype and Test", () => {
  it("reads every new artifact", () => {
    const raw = {
      prototypePlan: SAVED_PLAN,
      wireframes: savedWireframes(2),
      simulations: {
        items: [
          {
            id: "s1",
            stakeholder: "a",
            designDecision: "b",
            reaction: "c",
            checkQuestion: "d",
            wireframeId: "w1",
            createdAt: 3,
          },
        ],
        updatedAt: 3,
        version: 1,
      },
      testQuestions: {
        items: [{ id: "q1", question: "q?", createdAt: 4 }],
        updatedAt: 4,
        version: 1,
      },
      testFeedback: {
        items: [
          {
            id: "f1",
            stakeholder: "s",
            feedback: "היה בסדר",
            kind: "quote",
            warning: "vague",
            createdAt: 5,
          },
        ],
        updatedAt: 5,
        version: 1,
      },
      changeDecisions: {
        items: [
          {
            id: "d1",
            feedbackId: "f1",
            change: "c",
            decision: "modified",
            reason: "r",
            authorName: "Dana",
            createdAt: 6,
          },
        ],
        updatedAt: 6,
        version: 1,
      },
    };
    expect(toArtifacts(raw)).toEqual(raw);
  });

  it("drops malformed entries and never guesses (bad spec, unknown kinds, missing fields)", () => {
    const wireframes = savedWireframes(2);
    const bad = structuredClone(wireframes.items[1]) as unknown as Record<string, unknown>;
    bad.spec = { title: "x", components: [{ type: "script", text: "alert(1)" }] };
    const out = toArtifacts({
      prototypePlan: { description: "only one field" },
      wireframes: { ...wireframes, items: [wireframes.items[0], bad, "junk"] },
      testFeedback: {
        items: [
          { id: "f1", stakeholder: "s", feedback: "x", kind: "rumour", createdAt: 1 },
          {
            id: "f2",
            stakeholder: "s",
            feedback: "y",
            kind: "quote",
            warning: "loud",
            createdAt: 1,
          },
        ],
        updatedAt: 1,
        version: 1,
      },
      changeDecisions: {
        items: [{ id: "d1", feedbackId: "f1", change: "c", decision: "maybe", reason: "r" }],
        updatedAt: 1,
        version: 1,
      },
      testQuestions: "nope",
    });
    expect(out.prototypePlan).toBeUndefined();
    expect(out.wireframes?.items.map((w) => w.id)).toEqual(["w1"]);
    expect(out.testFeedback?.items).toEqual([
      { id: "f2", stakeholder: "s", feedback: "y", kind: "quote", createdAt: 1 },
    ]);
    expect(out.changeDecisions?.items).toEqual([]);
    expect(out.testQuestions).toBeUndefined();
  });

  it("an old project without the new fields has none of them", () => {
    expect(toArtifacts({ persona: { content: "p", updatedAt: 1, version: 1 } })).toEqual({
      persona: { content: "p", updatedAt: 1, version: 1 },
    });
  });
});
