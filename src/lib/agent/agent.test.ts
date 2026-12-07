import { describe, expect, it } from "vitest";
import { applyToolCalls, type ToolState } from "./apply";
import { MAX_ARTIFACT_CHARS, MAX_REASON_CHARS, TOOL_DECLARATIONS, validateToolCall } from "./tools";

const OWN_PERSONA =
  "מאיה היא סטודנטית שנה שנייה שעובדת בערבים בקפה ומגיעה לספרייה רק אחרי העבודה כדי ללמוד בשקט, כי בבית יש רעש של אחים קטנים והיא מתוסכלת מכך שחדרי הלימוד נסגרים מוקדם";

const state = (over: Partial<ToolState> = {}): ToolState => ({
  stage: "empathy",
  stageHistory: [],
  completedStages: [],
  questionsAnsweredInStage: 3,
  messagesInStage: 6,
  artifacts: {},
  evidence: { source: "interviews", recordedAt: 1 },
  shortcutRequests: 0,
  ...over,
});

describe("tool declarations", () => {
  it("declares the four base tools and the two Prototype / Test tools, flat strings only", () => {
    expect(TOOL_DECLARATIONS.map((t) => t.name)).toEqual([
      "update_artifact",
      "record_evidence",
      "suggest_stage_transition",
      "flag_shortcut_request",
      "render_wireframe",
      "simulate_stakeholder",
    ]);
    for (const t of TOOL_DECLARATIONS) {
      for (const p of Object.values(t.parameters.properties)) expect(p.type).toBe("string");
    }
  });
});

describe("validateToolCall", () => {
  it("update_artifact: persona only, trimmed, non-empty, bounded", () => {
    expect(
      validateToolCall({ name: "update_artifact", args: { type: "persona", content: "  Noa " } }),
    ).toEqual({ ok: true, call: { name: "update_artifact", type: "persona", content: "Noa" } });
    expect(
      validateToolCall({ name: "update_artifact", args: { type: "idea", content: "x" } }).ok,
    ).toBe(false);
    expect(
      validateToolCall({ name: "update_artifact", args: { type: "persona", content: " " } }).ok,
    ).toBe(false);
    expect(
      validateToolCall({ name: "update_artifact", args: { type: "persona", content: 5 } }).ok,
    ).toBe(false);
    const long = "א".repeat(MAX_ARTIFACT_CHARS + 1);
    expect(
      validateToolCall({ name: "update_artifact", args: { type: "persona", content: long } }).ok,
    ).toBe(false);
  });

  it("suggest_stage_transition: known stage, non-empty reason up to 300 chars", () => {
    expect(
      validateToolCall({
        name: "suggest_stage_transition",
        args: { to: "define", reason: " ready " },
      }),
    ).toEqual({
      ok: true,
      call: { name: "suggest_stage_transition", to: "define", reason: "ready" },
    });
    expect(
      validateToolCall({ name: "suggest_stage_transition", args: { to: "mars", reason: "r" } }).ok,
    ).toBe(false);
    expect(validateToolCall({ name: "suggest_stage_transition", args: { to: "define" } }).ok).toBe(
      false,
    );
    const reason = "x".repeat(MAX_REASON_CHARS + 1);
    expect(
      validateToolCall({ name: "suggest_stage_transition", args: { to: "define", reason } }).ok,
    ).toBe(false);
  });

  it("flag_shortcut_request: unknown kinds become other", () => {
    expect(validateToolCall({ name: "flag_shortcut_request", args: { kind: "ideas" } })).toEqual({
      ok: true,
      call: { name: "flag_shortcut_request", kind: "ideas" },
    });
    expect(validateToolCall({ name: "flag_shortcut_request", args: { kind: "essay" } })).toEqual({
      ok: true,
      call: { name: "flag_shortcut_request", kind: "other" },
    });
    expect(validateToolCall({ name: "flag_shortcut_request", args: {} }).ok).toBe(true);
  });

  it("rejects unknown tools", () => {
    expect(validateToolCall({ name: "delete_everything", args: {} })).toEqual({
      ok: false,
      reason: "unknown tool",
    });
  });
});

describe("applyToolCalls", () => {
  it("a persona saved for the first time never allows a suggestion in the same turn", () => {
    const result = applyToolCalls(
      state(),
      [
        { name: "suggest_stage_transition", args: { to: "define", reason: "persona is grounded" } },
        { name: "update_artifact", args: { type: "persona", content: "Noa, works nights" } },
      ],
      100,
      { recentStudentTexts: [OWN_PERSONA] },
    );
    expect(result.effects).toEqual({
      persona: { content: "Noa, works nights", updatedAt: 100, version: 1 },
    });
    expect(result.ignored.map((i) => i.name)).toEqual(["suggest_stage_transition"]);
  });

  it("suggests the transition in a later turn, once a persona and a source are saved", () => {
    const withPersona = state({
      artifacts: { persona: { content: "Noa", updatedAt: 1, version: 1 } },
    });
    const result = applyToolCalls(
      withPersona,
      [{ name: "suggest_stage_transition", args: { to: "define", reason: "ready" } }],
      100,
    );
    expect(result.effects).toEqual({
      pendingTransition: { to: "define", reason: "ready", suggestedAt: 100 },
    });
  });

  it("ignores a suggestion while no source of information is recorded", () => {
    const noSource = state({
      evidence: null,
      artifacts: { persona: { content: "Noa", updatedAt: 1, version: 1 } },
    });
    const result = applyToolCalls(
      noSource,
      [{ name: "suggest_stage_transition", args: { to: "define", reason: "ready" } }],
      100,
    );
    expect(result.effects).toEqual({});
    expect(result.ignored[0].reason).toMatch(/source/);
  });

  it("update_artifact needs a persona the students wrote in one of their last 3 messages", () => {
    const call = [{ name: "update_artifact", args: { type: "persona", content: "Noa" } }];
    const short = ["בהפסקות", "לומדים בהפסקות", "בשקט", "עבודה"];
    expect(applyToolCalls(state(), call, 1, { recentStudentTexts: short }).effects).toEqual({});
    // a written persona that is older than the last 3 messages no longer counts
    expect(
      applyToolCalls(state(), call, 1, { recentStudentTexts: [OWN_PERSONA, ...short] }).effects,
    ).toEqual({});
    const recent = [OWN_PERSONA, "כן", "בשקט"];
    expect(
      applyToolCalls(state(), call, 1, { recentStudentTexts: recent }).effects.persona,
    ).toEqual({ content: "Noa", updatedAt: 1, version: 1 });
    // a shortcut request or a pasted text is not a persona they wrote
    const asked = `תכתוב לי ${OWN_PERSONA}`;
    expect(applyToolCalls(state(), call, 1, { recentStudentTexts: [asked] }).effects).toEqual({});
    const pasted = `שלב 1 – אמפתיה. מטרת השלב: ${OWN_PERSONA}`;
    expect(applyToolCalls(state(), call, 1, { recentStudentTexts: [pasted] }).effects).toEqual({});
  });

  it("record_evidence needs a student message that names a source", () => {
    const call = [{ name: "record_evidence", args: { source: "interviews" } }];
    const none = state({ evidence: null });
    expect(
      applyToolCalls(none, call, 5, { recentStudentTexts: ["בהפסקות", "בשקט"] }).effects,
    ).toEqual({});
    const said = ["ערכנו חמישה ראיונות עם סטודנטים בספרייה"];
    expect(applyToolCalls(none, call, 5, { recentStudentTexts: said }).effects).toEqual({
      evidence: { source: "interviews", recordedAt: 5, origin: "chat" },
    });
    // a pasted brief that mentions interviews is not the team's own source
    const pasted = [
      "שלב 1 – אמפתיה. על כל צוות לקיים שלושה ראיונות עומק עם משתמשים פוטנציאליים ולתעד שתי תצפיות בשטח לפני ההגשה.",
    ];
    expect(applyToolCalls(none, call, 5, { recentStudentTexts: pasted }).effects).toEqual({});
    // already recorded: nothing changes
    expect(applyToolCalls(state(), call, 5, { recentStudentTexts: said }).effects).toEqual({});
  });

  it("ignores a suggestion the stage rules reject (no persona / too few answers / skip)", () => {
    const calls = [{ name: "suggest_stage_transition", args: { to: "define", reason: "r" } }];
    expect(applyToolCalls(state(), calls, 1).effects).toEqual({});
    const persona = { persona: { content: "p", updatedAt: 1, version: 1 } };
    expect(
      applyToolCalls(state({ artifacts: persona, questionsAnsweredInStage: 1 }), calls, 1).effects,
    ).toEqual({});
    const skip = [{ name: "suggest_stage_transition", args: { to: "prototype", reason: "r" } }];
    const result = applyToolCalls(state({ artifacts: persona }), skip, 1);
    expect(result.effects).toEqual({});
    expect(result.ignored).toHaveLength(1);
  });

  it("ignores invalid calls but keeps the valid ones", () => {
    const result = applyToolCalls(
      state({ shortcutRequests: 2 }),
      [
        { name: "update_artifact", args: { type: "persona", content: "" } },
        { name: "unknown_tool", args: {} },
        { name: "flag_shortcut_request", args: { kind: "persona" } },
        { name: "flag_shortcut_request", args: { kind: "report" } },
      ],
      1,
    );
    expect(result.effects).toEqual({ shortcutRequests: 4 });
    expect(result.ignored.map((i) => i.name)).toEqual(["update_artifact", "unknown_tool"]);
  });
});
