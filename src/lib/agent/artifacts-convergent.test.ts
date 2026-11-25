import { describe, expect, it } from "vitest";
import type { Artifacts, IdeaItem, StageId } from "@/lib/types";
import { applyToolCalls, type ToolState } from "./apply";

const HMW = "איך נוכל לעזור לסטודנטים שעובדים בערב למצוא מקום שקט ללמוד בקמפוס אחרי שמונה?";
const RATE =
  "לגבי האפליקציה שמזמינה חדר לימוד: רצויות גבוהה, ישימות בינונית, כדאיות גבוהה מאוד, חדשנות נמוכה ומורכבות בינונית";
const WHY =
  "בחרנו באפליקציה כי הסטודנטים שראיינו אמרו שהכי מתסכל אותם לחפש חדר פנוי בערב, והיא ישימה עם הכלים שיש לנו כבר בקורס";
const LEVELS = {
  desirability: "high",
  feasibility: "medium",
  viability: "high",
  innovation: "low",
  complexity: "medium",
};

const ideas = (n: number, author: IdeaItem["author"] = "team"): IdeaItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `i${i + 1}`,
    text: i === 0 ? "אפליקציה שמזמינה חדר לימוד מראש" : `רעיון שונה ${"אבגדהוזחטי"[i]} לגמרי`,
    author,
    createdAt: 1,
  }));

const state = (stage: StageId, artifacts: Artifacts = {}): ToolState => ({
  stage,
  stageHistory: [],
  completedStages: [],
  questionsAnsweredInStage: 3,
  messagesInStage: 6,
  artifacts,
  evidence: { source: "interviews", recordedAt: 1 },
  shortcutRequests: 0,
});
const call = (args: Record<string, unknown>) => ({ name: "update_artifact", args });
const ctx = (...texts: string[]) => ({
  recentStudentTexts: texts,
  recentStudentMessages: texts.map((text) => ({ text, authorName: "Dana Levi" })),
});

describe("ideate-convergent: ratings and choice", () => {
  const saved = { ideas: { items: ideas(3), updatedAt: 1, version: 1 } };
  const rate = call({ type: "ratings", ideaId: "i1", ...LEVELS });

  it("saves the team's rating and its justified choice", () => {
    const { effects, ignored } = applyToolCalls(
      state("ideate-convergent", saved),
      [rate, call({ type: "chosen_idea", ideaId: "i1", justification: WHY })],
      8,
      ctx(RATE, WHY),
    );
    expect(ignored).toEqual([]);
    expect(effects.ratings?.items).toEqual([{ ideaId: "i1", ...LEVELS, ratedBy: "team" }]);
    expect(effects.chosenIdea).toEqual({
      ideaId: "i1",
      justification: WHY,
      updatedAt: 8,
      version: 1,
    });
  });

  it("the companion never rates first and never upgrades a level", () => {
    const first = applyToolCalls(
      state("ideate-convergent", saved),
      [rate],
      8,
      ctx("איזה רעיון הכי טוב?"),
    );
    expect(first.effects).toEqual({});
    const up = call({ type: "ratings", ideaId: "i1", ...LEVELS, innovation: "high" });
    expect(applyToolCalls(state("ideate-convergent", saved), [up], 8, ctx(RATE)).effects).toEqual(
      {},
    );
  });

  it("a short justification is not saved", () => {
    const short = "בחרנו באפליקציה כי היא הכי טובה";
    const pick = call({ type: "chosen_idea", ideaId: "i1", justification: short });
    expect(
      applyToolCalls(state("ideate-convergent", saved), [pick], 8, ctx(short)).effects,
    ).toEqual({});
  });
});

describe("transitions use what was saved before this turn", () => {
  it("define -> ideate-divergent needs problem + a value with a stakeholder", () => {
    const go = { name: "suggest_stage_transition", args: { to: "ideate-divergent", reason: "r" } };
    expect(applyToolCalls(state("define"), [go], 1).effects.pendingTransition).toBeUndefined();
    const done: Artifacts = {
      problem: { hmw: HMW, mainValue: "שקט", stakeholder: "סטודנטים", updatedAt: 1, version: 1 },
      values: {
        items: [{ value: "שקט", stakeholder: "סטודנטים", priority: 1 }],
        updatedAt: 1,
        version: 1,
      },
    };
    expect(applyToolCalls(state("define", done), [go], 1).effects.pendingTransition?.to).toBe(
      "ideate-divergent",
    );
  });
});
