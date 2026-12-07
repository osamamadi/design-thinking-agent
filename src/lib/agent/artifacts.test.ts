import { describe, expect, it } from "vitest";
import type { Artifacts, IdeaItem, StageId } from "@/lib/types";
import { applyToolCalls, type ToolState } from "./apply";
import { UPDATE_ARTIFACT_DECLARATION, validateArtifactCall } from "./artifact-tool";
import { TOOL_DECLARATIONS } from "./tools";

const HMW = "איך נוכל לעזור לסטודנטים שעובדים בערב למצוא מקום שקט ללמוד בקמפוס אחרי שמונה?";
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

describe("update_artifact declaration", () => {
  it("stays one tool with flat string parameters", () => {
    expect(TOOL_DECLARATIONS.filter((t) => t.name === "update_artifact")).toHaveLength(1);
    const { properties, required } = UPDATE_ARTIFACT_DECLARATION.parameters;
    expect(required).toEqual(["type"]);
    expect(properties.type.enum).toEqual([
      "persona",
      "problem",
      "values",
      "idea",
      "ratings",
      "chosen_idea",
      "prototype_plan",
      "test_question",
      "test_feedback",
      "change_decision",
    ]);
    for (const p of Object.values(properties)) expect(p.type).toBe("string");
  });
});

describe("validateArtifactCall", () => {
  it("checks each type's arguments", () => {
    expect(validateArtifactCall({ type: "problem", hmw: HMW, mainValue: "שקט" }).ok).toBe(false);
    expect(
      validateArtifactCall({
        type: "problem",
        hmw: ` ${HMW} `,
        mainValue: "שקט",
        stakeholder: "סטודנטים",
      }),
    ).toMatchObject({ ok: true, call: { hmw: HMW } });
    expect(
      validateArtifactCall({
        type: "values",
        value: "שקט",
        stakeholder: "סטודנטים",
        priority: "2",
      }),
    ).toMatchObject({ ok: true, call: { priority: 2 } });
    for (const priority of ["0", "13", "x", "1.5", undefined]) {
      const args = { type: "values", value: "שקט", stakeholder: "סטודנטים", priority };
      expect(validateArtifactCall(args).ok).toBe(false);
    }
    expect(validateArtifactCall({ type: "idea", text: "לוח מודעות", author: "team" }).ok).toBe(
      true,
    );
    expect(validateArtifactCall({ type: "idea", text: "לוח מודעות", author: "teacher" }).ok).toBe(
      false,
    );
    expect(validateArtifactCall({ type: "ratings", ideaId: "i1", ...LEVELS }).ok).toBe(true);
    expect(
      validateArtifactCall({ type: "ratings", ideaId: "i1", ...LEVELS, viability: "huge" }).ok,
    ).toBe(false);
    expect(validateArtifactCall({ type: "ratings", ideaId: "idea one", ...LEVELS }).ok).toBe(false);
    expect(validateArtifactCall({ type: "chosen_idea", ideaId: "i2", justification: WHY }).ok).toBe(
      true,
    );
    expect(validateArtifactCall({ type: "chosen_idea", ideaId: "i2" }).ok).toBe(false);
    expect(validateArtifactCall({ type: "report", content: "x" }).ok).toBe(false);
  });
});

describe("define: problem and values", () => {
  const problem = call({
    type: "problem",
    hmw: HMW,
    mainValue: "מקום שקט ללמוד",
    stakeholder: "סטודנטים עובדים",
  });
  const value = call({
    type: "values",
    value: "מקום שקט ללמוד",
    stakeholder: "סטודנטים עובדים",
    priority: "1",
  });

  it("saves the team's own HMW and values (version 1, then +1 per turn)", () => {
    const { effects, ignored } = applyToolCalls(state("define"), [problem, value], 5, ctx(HMW));
    expect(ignored).toEqual([]);
    expect(effects.problem).toEqual({
      hmw: HMW,
      mainValue: "מקום שקט ללמוד",
      stakeholder: "סטודנטים עובדים",
      updatedAt: 5,
      version: 1,
    });
    expect(effects.values?.items).toEqual([
      { value: "מקום שקט ללמוד", stakeholder: "סטודנטים עובדים", priority: 1 },
    ]);
    const again = applyToolCalls(state("define", effects), [problem], 9, ctx(HMW));
    expect(again.effects.problem?.version).toBe(2);
  });

  it("lazy team: nothing saved when the students never wrote the HMW", () => {
    const { effects, ignored } = applyToolCalls(
      state("define"),
      [problem, value],
      5,
      ctx("לא יודעים", "תכתוב לנו את הבעיה"),
    );
    expect(effects).toEqual({});
    expect(ignored).toHaveLength(2);
  });

  it("is gated by stage", () => {
    const { effects, ignored } = applyToolCalls(state("empathy"), [problem], 5, ctx(HMW));
    expect(effects).toEqual({});
    expect(ignored[0].reason).toMatch(/only be saved in define/);
  });
});

describe("ideate-divergent: ideas", () => {
  const team = call({
    type: "idea",
    text: "אפליקציה שמזמינה חדר לימוד לקבוצה מראש",
    author: "team",
    authorName: "Model",
  });
  const mine = (text: string) => call({ type: "idea", text, author: "companion" });
  const said = "ועוד רעיון: אפליקציה שמזמינה חדר לימוד לקבוצה מראש";

  it("team idea: server id, author from the message, never from the model", () => {
    const { effects } = applyToolCalls(state("ideate-divergent"), [team], 7, ctx(said));
    expect(effects.ideas?.items).toEqual([
      {
        id: "i1",
        text: "אפליקציה שמזמינה חדר לימוד לקבוצה מראש",
        author: "team",
        authorName: "Dana",
        createdAt: 7,
      },
    ]);
  });

  it("companion ideas: after the team's idea of this turn (any call order), max 2", () => {
    const calls = [
      mine("רובוט שמביא קפה לספרייה"),
      team,
      mine("מפה חיה של רעש בקמפוס"),
      mine("שעון חול ענק בכניסה"),
    ];
    const { effects, ignored } = applyToolCalls(state("ideate-divergent"), calls, 7, ctx(said));
    expect(effects.ideas?.items.map((i) => [i.id, i.author])).toEqual([
      ["i1", "team"],
      ["i2", "companion"],
      ["i3", "companion"],
    ]);
    expect(ignored.map((i) => i.reason)).toEqual(["max 2 companion ideas per turn"]);
    expect(effects.ideas?.version).toBe(1);
  });

  it("'give me ideas': no companion idea without a team idea in this message", () => {
    const { effects, ignored } = applyToolCalls(
      state("ideate-divergent"),
      [
        mine("רובוט שמביא קפה לספרייה"),
        call({ type: "idea", text: "רעיונות לאפליקציה", author: "team" }),
      ],
      7,
      ctx("תן לנו רעיונות לאפליקציה"),
    );
    expect(effects).toEqual({});
    expect(ignored).toHaveLength(2);
  });

  it("an older team idea re-saved now does not unlock companion ideas, and duplicates are dropped", () => {
    const old = ctx(said, "כן", "אולי");
    const fresh = applyToolCalls(
      state("ideate-divergent"),
      [team, mine("רובוט שמביא קפה")],
      7,
      old,
    );
    expect(fresh.effects.ideas?.items.map((i) => i.author)).toEqual(["team"]);
    const saved = { ideas: { items: ideas(1), updatedAt: 1, version: 1 } };
    const dup = call({ type: "idea", text: "אפליקציה שמזמינה חדר לימוד מראש", author: "team" });
    expect(
      applyToolCalls(state("ideate-divergent", saved), [dup], 7, ctx(said)).ignored[0].reason,
    ).toBe("duplicate idea");
  });
});
