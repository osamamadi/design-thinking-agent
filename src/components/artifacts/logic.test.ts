import { describe, expect, it } from "vitest";
import type { Artifacts, IdeaRating, Level } from "@/lib/types";
import {
  changedKeys,
  feedbackNumbers,
  ideaCounts,
  latestWireframe,
  stagePath,
  ideaNumbers,
  levelPosition,
  levelRank,
  placeRatings,
  presentKeys,
  slotOffset,
  sortValues,
  versionMap,
  versionSignature,
} from "./logic";

const v = { updatedAt: 0 };
const rating = (ideaId: string, innovation: Level, complexity: Level): IdeaRating => ({
  ideaId,
  desirability: "high",
  feasibility: "medium",
  viability: "low",
  innovation,
  complexity,
  ratedBy: "team",
});

describe("versions", () => {
  const artifacts: Artifacts = {
    persona: { ...v, content: "x", version: 2 },
    ideas: { ...v, version: 5, items: [] },
  };

  it("maps only the saved artifacts", () => {
    expect(versionMap(artifacts)).toEqual({ persona: 2, ideas: 5 });
    expect(versionSignature(versionMap(artifacts))).toBe("2.0.0.5.0.0.0.0.0.0.0.0");
  });

  it("reports nothing on first load", () => {
    expect(changedKeys(null, { persona: 2 })).toEqual([]);
  });

  it("reports new and bumped artifacts in panel order", () => {
    expect(changedKeys({ persona: 2, ideas: 5 }, { persona: 2, ideas: 6, problem: 1 })).toEqual([
      "problem",
      "ideas",
    ]);
  });

  it("ignores unchanged and removed artifacts", () => {
    expect(changedKeys({ persona: 2, ideas: 5 }, { persona: 2 })).toEqual([]);
  });
});

describe("presentKeys", () => {
  it("skips missing and empty lists", () => {
    expect(presentKeys(null)).toEqual([]);
    expect(
      presentKeys({
        persona: { ...v, version: 1, content: "x" },
        values: { ...v, version: 1, items: [] },
        chosenIdea: { ...v, version: 1, ideaId: "i1", justification: "y" },
      }),
    ).toEqual(["persona", "chosenIdea"]);
  });
});

describe("sortValues", () => {
  it("orders by priority and keeps ties stable", () => {
    const sorted = sortValues([
      { value: "c", stakeholder: "s", priority: 3 },
      { value: "a", stakeholder: "s", priority: 1 },
      { value: "b1", stakeholder: "s", priority: 2 },
      { value: "b2", stakeholder: "s", priority: 2 },
    ]);
    expect(sorted.map((x) => x.value)).toEqual(["a", "b1", "b2", "c"]);
  });
});

describe("ideas", () => {
  const items = [
    { id: "i1", text: "a", author: "team" as const, createdAt: 0 },
    { id: "i2", text: "b", author: "companion" as const, createdAt: 1 },
    { id: "i7", text: "c", author: "team" as const, createdAt: 2 },
  ];

  it("numbers ideas in board order", () => {
    const n = ideaNumbers({ ...v, version: 1, items });
    expect([n.get("i1"), n.get("i2"), n.get("i7")]).toEqual([1, 2, 3]);
    expect(ideaNumbers(undefined).size).toBe(0);
  });

  it("counts by author", () => {
    expect(ideaCounts(items)).toEqual({ total: 3, team: 2, companion: 1 });
  });
});

describe("levels", () => {
  it("ranks and positions", () => {
    expect([levelRank("low"), levelRank("medium"), levelRank("high")]).toEqual([1, 2, 3]);
    expect(levelPosition("medium")).toBe(0.5);
    expect(levelPosition("low")).toBeLessThan(0.5);
    expect(levelPosition("high")).toBeGreaterThan(0.5);
  });
});

describe("placeRatings", () => {
  const numbers = new Map([
    ["i1", 1],
    ["i2", 2],
    ["i3", 3],
  ]);

  it("places ideas by complexity (x) and innovation (y), sorted by number", () => {
    const pts = placeRatings([rating("i3", "high", "low"), rating("i1", "low", "high")], numbers);
    expect(pts.map((p) => p.number)).toEqual([1, 3]);
    expect(pts[1]).toMatchObject({ x: 1 / 6, y: 5 / 6, slot: 0, slotCount: 1 });
  });

  it("gives ideas in the same cell their own slot", () => {
    const pts = placeRatings(
      [rating("i1", "high", "low"), rating("i2", "high", "low"), rating("i3", "low", "low")],
      numbers,
    );
    expect(pts.map((p) => [p.slot, p.slotCount])).toEqual([
      [0, 2],
      [1, 2],
      [0, 1],
    ]);
  });

  it("keeps a rating whose idea left the board, without a number", () => {
    expect(placeRatings([rating("gone", "low", "low")], numbers)[0].number).toBeNull();
  });
});

describe("slotOffset", () => {
  it("centres a single dot and separates several", () => {
    expect(slotOffset(0, 1)).toEqual({ dx: 0, dy: 0 });
    const a = slotOffset(0, 2);
    const b = slotOffset(1, 2);
    expect(a.dx).toBe(-b.dx);
    const three = [0, 1, 2].map((i) => slotOffset(i, 3));
    expect(new Set(three.map((o) => `${o.dx},${o.dy}`)).size).toBe(3);
  });
});

describe("prototype and test helpers", () => {
  const spec = { version: 1 as const, title: "t", components: [] };
  const w = (id: string, number: number) => ({
    id,
    number,
    spec,
    author: "companion" as const,
    changeNote: "",
    createdAt: number,
  });

  it("picks the highest-numbered wireframe, whatever the stored order", () => {
    expect(latestWireframe(undefined)).toBeNull();
    expect(latestWireframe([])).toBeNull();
    expect(latestWireframe([w("w2", 2), w("w3", 3), w("w1", 1)])?.id).toBe("w3");
  });

  it("numbers feedback in saved order", () => {
    const n = feedbackNumbers([{ id: "f1" }, { id: "f4" }]);
    expect(n.get("f4")).toBe(2);
    expect(n.get("missing")).toBeUndefined();
  });

  it("builds the stage path with moves back marked", () => {
    expect(stagePath([], "empathy")).toEqual([{ stage: "empathy", back: false }]);
    const at = 0;
    const path = stagePath(
      [
        { from: "empathy", to: "define", at, initiatedBy: "agent", messagesInStage: 1 },
        { from: "define", to: "empathy", at, initiatedBy: "student", messagesInStage: 1 },
        { from: "empathy", to: "define", at, initiatedBy: "agent", messagesInStage: 1 },
      ],
      "define",
    );
    expect(path.map((s) => s.stage)).toEqual(["empathy", "define", "empathy", "define"]);
    expect(path.map((s) => s.back)).toEqual([false, false, true, false]);
  });

  it("shows the new artifact kinds only when they hold something", () => {
    const keys = presentKeys({
      testQuestions: { updatedAt: 0, version: 1, items: [] },
      prototypePlan: {
        updatedAt: 0,
        version: 1,
        description: "d",
        users: "u",
        task: "t",
        testGoal: "g",
        successSignal: "s",
      },
    });
    expect(keys).toEqual(["prototypePlan"]);
  });
});
