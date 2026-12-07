import { describe, expect, it } from "vitest";
import type { Artifacts } from "@/lib/types";
import { applyToolCalls } from "./apply";
import {
  ctx,
  PLAN_ARGS,
  PLAN_MSG,
  PROBLEM,
  RENDER_ARGS,
  SAVED_PLAN,
  savedWireframes,
  SIMULATION_ARGS,
  SPEC,
  toolState,
  update,
} from "./prototype-fixtures";
import { validateToolCall } from "./tools";

const render = (args: Record<string, unknown> = RENDER_ARGS) => ({
  name: "render_wireframe",
  args,
});
const simulate = (args: Record<string, unknown> = SIMULATION_ARGS) => ({
  name: "simulate_stakeholder",
  args,
});
const withPlan: Artifacts = { prototypePlan: SAVED_PLAN, problem: PROBLEM };
const withWireframe: Artifacts = { ...withPlan, wireframes: savedWireframes(1) };

describe("update_artifact(prototype_plan)", () => {
  it("saves the plan from the team's own words, then a new call replaces it and bumps the version", () => {
    const first = applyToolCalls(toolState("prototype"), [update(PLAN_ARGS)], 5, ctx(PLAN_MSG));
    expect(first.ignored).toEqual([]);
    expect(first.effects.prototypePlan).toEqual({
      ...SAVED_PLAN,
      updatedAt: 5,
      version: 1,
    });
    const again = applyToolCalls(
      toolState("prototype", { prototypePlan: first.effects.prototypePlan }),
      [update({ ...PLAN_ARGS, task: "להזמין חדר לשעה שמונה בערב" })],
      9,
      ctx(PLAN_MSG),
    );
    expect(again.effects.prototypePlan?.version).toBe(2);
    expect(again.effects.prototypePlan?.task).toBe("להזמין חדר לשעה שמונה בערב");
  });

  it("refuses a plan the model wrote, a field under 3 words, and the wrong stage", () => {
    const invented = { ...PLAN_ARGS, successSignal: "שיעור המרה מעל שמונים אחוז בניסוי" };
    expect(
      applyToolCalls(toolState("prototype"), [update(invented)], 5, ctx(PLAN_MSG)).ignored,
    ).toEqual([
      { name: "update_artifact", reason: "successSignal does not come from the students' words" },
    ]);
    const short = { ...PLAN_ARGS, users: "סטודנטים" };
    expect(
      applyToolCalls(toolState("prototype"), [update(short)], 5, ctx(PLAN_MSG)).ignored[0].reason,
    ).toBe("users needs 3+ words");
    expect(
      applyToolCalls(toolState("prototype"), [update(PLAN_ARGS)], 5, ctx("תכתבו לנו תוכנית"))
        .effects,
    ).toEqual({});
    expect(
      applyToolCalls(toolState("test"), [update(PLAN_ARGS)], 5, ctx(PLAN_MSG)).ignored[0].reason,
    ).toBe("prototype_plan can only be saved in prototype");
  });

  it("only looks at the last 6 student messages", () => {
    const later = Array.from({ length: 6 }, (_, i) => `הודעה נוספת מספר ${i + 1} בלי תוכנית`);
    expect(
      applyToolCalls(toolState("prototype"), [update(PLAN_ARGS)], 5, ctx(PLAN_MSG, ...later))
        .effects,
    ).toEqual({});
  });
});

describe("render_wireframe", () => {
  it("validates the spec string: JSON, schema, change note", () => {
    expect(validateToolCall(render()).ok).toBe(true);
    expect(validateToolCall(render({ ...RENDER_ARGS, spec: "{not json" }))).toEqual({
      ok: false,
      reason: "spec is not JSON",
    });
    const html = { components: [{ type: "html", text: "<script>alert(1)</script>" }] };
    expect(validateToolCall(render({ ...RENDER_ARGS, spec: JSON.stringify(html) })).ok).toBe(false);
    const style = { components: [{ type: "header", text: "x", color: "red" }] };
    expect(validateToolCall(render({ ...RENDER_ARGS, spec: JSON.stringify(style) })).ok).toBe(
      false,
    );
    expect(validateToolCall(render({ ...RENDER_ARGS, change_note: " " })).ok).toBe(false);
    expect(validateToolCall(render({ ...RENDER_ARGS, spec: "[1,2]" })).ok).toBe(false);
  });

  it("is refused before a plan exists and in the turn the plan is first saved", () => {
    const none = applyToolCalls(toolState("prototype"), [render()], 5, ctx(PLAN_MSG));
    expect(none.effects).toEqual({});
    expect(none.ignored[0].reason).toBe(
      "render_wireframe needs a prototype plan saved in an earlier turn",
    );
    const same = applyToolCalls(
      toolState("prototype"),
      [update(PLAN_ARGS), render()],
      5,
      ctx(PLAN_MSG),
    );
    expect(same.effects.prototypePlan).toBeDefined();
    expect(same.effects.wireframes).toBeUndefined();
  });

  it("saves a validated spec with server ids, after a plan from an earlier turn; at most 1 per turn", () => {
    const { effects, ignored } = applyToolCalls(
      toolState("prototype", withPlan),
      [render(), render()],
      7,
      ctx("נראה טוב"),
    );
    expect(ignored).toEqual([{ name: "render_wireframe", reason: "max 1 wireframe per turn" }]);
    expect(effects.wireframes?.items).toEqual([
      {
        id: "w1",
        number: 1,
        spec: {
          version: 1,
          title: RENDER_ARGS.title,
          components: SPEC.components.map((c, i) => ({ id: `c${i + 1}`, ...c })),
        },
        author: "companion",
        changeNote: RENDER_ARGS.change_note,
        createdAt: 7,
      },
    ]);
  });

  it("stops at 20 versions", () => {
    const full = { ...withPlan, wireframes: savedWireframes(20) };
    expect(
      applyToolCalls(toolState("prototype", full), [render()], 7, ctx("x")).ignored[0].reason,
    ).toBe("limit: at most 20 wireframe versions");
  });

  it("in Test: only after an accepted or modified decision newer than the latest wireframe", () => {
    const decision = (decisionKind: "accepted" | "rejected" | "modified", createdAt: number) => ({
      items: [
        {
          id: "d1",
          feedbackId: "f1",
          change: "x",
          decision: decisionKind,
          reason: "y",
          createdAt,
        },
      ],
      updatedAt: createdAt,
      version: 1,
    });
    const base = { ...withPlan, wireframes: savedWireframes(1, 20) };
    const run = (artifacts: Artifacts) =>
      applyToolCalls(toolState("test", artifacts), [render()], 50, ctx("x")).effects.wireframes;
    expect(run(base)).toBeUndefined();
    expect(run({ ...base, changeDecisions: decision("rejected", 30) })).toBeUndefined();
    expect(run({ ...base, changeDecisions: decision("accepted", 10) })).toBeUndefined();
    expect(run({ ...base, changeDecisions: decision("accepted", 30) })?.items).toHaveLength(2);
    expect(run({ ...base, changeDecisions: decision("modified", 30) })?.items.at(-1)).toMatchObject(
      { id: "w2", number: 2 },
    );
  });

  it("does not exist in the earlier stages", () => {
    expect(
      applyToolCalls(toolState("ideate-convergent", withPlan), [render()], 5, ctx("x")).ignored[0]
        .reason,
    ).toBe("render_wireframe is only available in prototype and test");
  });
});

describe("simulate_stakeholder", () => {
  it("records a labelled simulation tied to the latest wireframe, for a stakeholder the team named", () => {
    const { effects, ignored } = applyToolCalls(
      toolState("prototype", withWireframe),
      [simulate()],
      8,
      ctx("נמשיך"),
    );
    expect(ignored).toEqual([]);
    expect(effects.simulations?.items).toEqual([
      {
        id: "s1",
        stakeholder: SIMULATION_ARGS.stakeholder,
        designDecision: SIMULATION_ARGS.design_decision,
        reaction: SIMULATION_ARGS.reaction,
        checkQuestion: SIMULATION_ARGS.check_question,
        wireframeId: "w1",
        createdAt: 8,
      },
    ]);
  });

  it("needs a plan and a wireframe from earlier turns", () => {
    expect(
      applyToolCalls(toolState("prototype", withPlan), [render(), simulate()], 8, ctx("x")).effects
        .simulations,
    ).toBeUndefined();
    expect(
      applyToolCalls(toolState("prototype", {}), [simulate()], 8, ctx("x")).ignored[0].reason,
    ).toBe("simulate_stakeholder needs a prototype plan saved in an earlier turn");
  });

  it("refuses a stakeholder nobody named, and accepts one from the brief or the last messages", () => {
    const stranger = { ...SIMULATION_ARGS, stakeholder: "משקיע הון סיכון" };
    const plain = { ...withWireframe, problem: undefined };
    expect(
      applyToolCalls(toolState("prototype", plain), [simulate(stranger)], 8, ctx("x")).ignored[0]
        .reason,
    ).toBe("the stakeholder is not one the team named");
    expect(
      applyToolCalls(toolState("prototype", plain), [simulate(stranger)], 8, {
        ...ctx("x"),
        briefStakeholders: "משקיעי הון סיכון שמממנים את המיזם",
      }).ignored,
    ).toEqual([]);
    expect(
      applyToolCalls(
        toolState("prototype", plain),
        [simulate(stranger)],
        8,
        ctx("נראה לנו שגם משקיע הון סיכון יסתכל על זה"),
      ).ignored,
    ).toEqual([]);
  });

  it("at most 2 per turn and 12 in all; never in Test (the companion never plays the customer)", () => {
    const three = applyToolCalls(
      toolState("prototype", withWireframe),
      [simulate(), simulate(), simulate()],
      8,
      ctx("x"),
    );
    expect(three.effects.simulations?.items.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(three.ignored[0].reason).toBe("max 2 simulations per turn");
    const twelve = {
      ...withWireframe,
      simulations: {
        items: Array.from({ length: 12 }, (_, i) => ({
          id: `s${i + 1}`,
          stakeholder: "x",
          designDecision: "x",
          reaction: "x",
          checkQuestion: "x",
          wireframeId: "w1",
          createdAt: 1,
        })),
        updatedAt: 1,
        version: 1,
      },
    };
    expect(
      applyToolCalls(toolState("prototype", twelve), [simulate()], 8, ctx("x")).ignored[0].reason,
    ).toBe("limit: at most 12 simulations");
    expect(
      applyToolCalls(toolState("test", withWireframe), [simulate()], 8, ctx("x")).ignored[0].reason,
    ).toBe("simulate_stakeholder is only available in prototype");
  });

  it("requires every field, including the check question", () => {
    expect(validateToolCall(simulate({ ...SIMULATION_ARGS, check_question: "" }))).toEqual({
      ok: false,
      reason: "empty check_question",
    });
  });
});

describe("leaving Prototype", () => {
  const go = { name: "suggest_stage_transition", args: { to: "test", reason: "ready" } };
  it("needs a plan and a wireframe saved before this turn", () => {
    expect(
      applyToolCalls(toolState("prototype", withPlan), [go], 1).effects.pendingTransition,
    ).toBeUndefined();
    expect(
      applyToolCalls(toolState("prototype", withPlan), [render(), go], 1, ctx("x")).effects
        .pendingTransition,
    ).toBeUndefined();
    expect(
      applyToolCalls(toolState("prototype", withWireframe), [go], 1).effects.pendingTransition?.to,
    ).toBe("test");
  });

  it("Test offers no next stage", () => {
    for (const to of ["prototype", "test", "empathy"]) {
      const call = { name: "suggest_stage_transition", args: { to, reason: "r" } };
      expect(
        applyToolCalls(toolState("test", withWireframe), [call], 1).effects.pendingTransition,
      ).toBeUndefined();
    }
  });
});

describe("old projects", () => {
  it("an earlier-stage project without the new artifacts behaves as before", () => {
    const result = applyToolCalls(
      toolState("define"),
      [{ name: "flag_shortcut_request", args: { kind: "wireframe" } }],
      1,
    );
    expect(result.effects).toEqual({ shortcutRequests: 1 });
    expect(result.applied).toEqual([{ name: "flag_shortcut_request", kind: "wireframe" }]);
  });
});
