import { describe, expect, it } from "vitest";
import { applyToolCalls, type ToolState } from "./apply";
import { MAX_ARTIFACT_CHARS, MAX_REASON_CHARS, TOOL_DECLARATIONS, validateToolCall } from "./tools";

const state = (over: Partial<ToolState> = {}): ToolState => ({
  stage: "empathy",
  stageHistory: [],
  completedStages: [],
  questionsAnsweredInStage: 3,
  messagesInStage: 6,
  artifacts: {},
  shortcutRequests: 0,
  ...over,
});

describe("tool declarations", () => {
  it("declares the three tools", () => {
    expect(TOOL_DECLARATIONS.map((t) => t.name)).toEqual([
      "update_artifact",
      "suggest_stage_transition",
      "flag_shortcut_request",
    ]);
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
  it("saves the persona before validating a suggestion in the same turn", () => {
    const result = applyToolCalls(
      state(),
      [
        { name: "suggest_stage_transition", args: { to: "define", reason: "persona is grounded" } },
        { name: "update_artifact", args: { type: "persona", content: "Noa, works nights" } },
      ],
      100,
    );
    expect(result.effects).toEqual({
      persona: { content: "Noa, works nights", updatedAt: 100 },
      pendingTransition: { to: "define", reason: "persona is grounded", suggestedAt: 100 },
    });
    expect(result.ignored).toEqual([]);
    expect(result.applied.map((c) => c.name)).toEqual([
      "update_artifact",
      "suggest_stage_transition",
    ]);
  });

  it("ignores a suggestion the stage rules reject (no persona / too few answers / skip)", () => {
    const calls = [{ name: "suggest_stage_transition", args: { to: "define", reason: "r" } }];
    expect(applyToolCalls(state(), calls, 1).effects).toEqual({});
    const persona = { persona: { content: "p", updatedAt: 1 } };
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
