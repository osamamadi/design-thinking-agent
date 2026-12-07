import { describe, expect, it } from "vitest";
import { STAGES, type Message } from "@/lib/types";
import {
  applyTransition,
  canGoBack,
  intensityFor,
  isEarlier,
  isQuestionAnswered,
  nextStage,
  previousCompanionText,
  stageFileName,
  transitionConditionsMet,
  validateTransition,
  wordCount,
  type StageState,
} from "./index";

const empathy = (over: Partial<StageState> = {}): StageState => ({
  stage: "empathy",
  stageHistory: [],
  completedStages: [],
  questionsAnsweredInStage: 2,
  messagesInStage: 8,
  artifacts: { persona: { content: "Noa, 2nd year student", updatedAt: 1, version: 1 } },
  evidence: { source: "interviews", recordedAt: 1 },
  ...over,
});

describe("stage order", () => {
  it("knows the next stage and the order", () => {
    expect(nextStage("empathy")).toBe("define");
    expect(nextStage("define")).toBe("ideate-divergent");
    expect(nextStage("test")).toBeNull();
    expect(isEarlier("empathy", "define")).toBe(true);
    expect(isEarlier("define", "define")).toBe(false);
    expect(isEarlier("test", "define")).toBe(false);
  });

  it("maps stage ids to prompt file names with underscores", () => {
    expect(stageFileName("empathy")).toBe("empathy.md");
    expect(stageFileName("ideate-divergent")).toBe("ideate_divergent.md");
    expect(stageFileName("ideate-convergent")).toBe("ideate_convergent.md");
  });
});

describe("intensityFor", () => {
  it.each([
    [0, "HIGH"],
    [1, "HIGH"],
    [2, "MEDIUM"],
    [3, "MEDIUM"],
    [4, "LOW"],
    [9, "LOW"],
  ] as const)("%i answered -> %s", (answered, level) => {
    expect(intensityFor("empathy", answered, 1)).toBe(level);
    expect(intensityFor("define", answered, 1)).toBe(level);
  });

  it("ideate-divergent is permissive (LOW) from the first student idea", () => {
    expect(intensityFor("ideate-divergent", 0, 1)).toBe("LOW");
    expect(intensityFor("ideate-divergent", 0, 0)).toBe("HIGH");
    expect(intensityFor("ideate-convergent", 0, 1)).toBe("HIGH");
  });
});

describe("question answered", () => {
  it("counts words on trimmed whitespace", () => {
    expect(wordCount("  a  b\n c ")).toBe(3);
    expect(wordCount("   ")).toBe(0);
  });

  it("needs more than 3 words and a question in the previous companion message", () => {
    expect(isQuestionAnswered("הם סטודנטים שעובדים בערב", "מי המשתמשים?")).toBe(true);
    expect(isQuestionAnswered("هم طلاب يعملون مساء", "من هم المستخدمون؟")).toBe(true);
    expect(isQuestionAnswered("סטודנטים שעובדים בערב", "מי המשתמשים?")).toBe(false);
    expect(isQuestionAnswered("הם סטודנטים שעובדים בערב", "ספרו לי עוד.")).toBe(false);
    expect(isQuestionAnswered("הם סטודנטים שעובדים בערב", null)).toBe(false);
  });

  it("finds the last companion message before the student message", () => {
    const m = (id: string, role: Message["role"], text: string, createdAt: number): Message => ({
      id,
      role,
      text,
      createdAt,
      status: "complete",
    });
    const messages = [
      m("a", "student", "hi", 1),
      m("a_r", "companion", "first?", 2),
      m("b", "student", "x", 3),
      m("b_r", "companion", "second?", 4),
      m("c", "student", "now", 5),
    ];
    expect(previousCompanionText(messages, messages[4])).toBe("second?");
    expect(previousCompanionText(messages, messages[2])).toBe("first?");
    expect(previousCompanionText(messages, messages[0])).toBeNull();
  });
});

describe("validateTransition", () => {
  it("allows exactly the next stage with 2 answers and a persona", () => {
    expect(validateTransition(empathy(), "define")).toEqual({ ok: true });
    expect(transitionConditionsMet(empathy())).toBe(true);
  });

  it("rejects skipping, going back, staying, too few answers, missing persona", () => {
    expect(validateTransition(empathy(), "ideate-divergent").ok).toBe(false);
    expect(validateTransition(empathy(), "empathy").ok).toBe(false);
    expect(validateTransition(empathy({ stage: "define" }), "empathy").ok).toBe(false);
    expect(validateTransition(empathy({ questionsAnsweredInStage: 1 }), "define").ok).toBe(false);
    expect(validateTransition(empathy({ artifacts: {} }), "define").ok).toBe(false);
    expect(
      validateTransition(
        empathy({ artifacts: { persona: { content: "  ", updatedAt: 1, version: 1 } } }),
        "define",
      ).ok,
    ).toBe(false);
    expect(transitionConditionsMet(empathy({ artifacts: {} }))).toBe(false);
  });

  it("leaving Prototype needs a plan and a wireframe; Test never has a next stage", () => {
    expect(validateTransition(empathy({ stage: "prototype", artifacts: {} }), "test")).toEqual({
      ok: false,
      reason: "missing artifact: a prototype plan in the team's words and at least one wireframe",
    });
    expect(validateTransition(empathy({ stage: "test" }), "test").ok).toBe(false);
    for (const to of STAGES) {
      expect(validateTransition(empathy({ stage: "test" }), to).ok).toBe(false);
    }
  });
});

describe("applyTransition", () => {
  it("forward: new stage, counters reset, history entry, completed stage, artifacts untouched", () => {
    const change = applyTransition(empathy(), "define", "agent", 500);
    expect(change).toEqual({
      stage: "define",
      stageEnteredAt: 500,
      stageHistory: [
        {
          from: "empathy",
          to: "define",
          at: 500,
          initiatedBy: "agent",
          briefVersionId: null,
          messagesInStage: 8,
        },
      ],
      completedStages: ["empathy"],
      questionsAnsweredInStage: 0,
      messagesInStage: 0,
      pendingTransition: null,
    });
    expect(change).not.toHaveProperty("artifacts");
  });

  it("back: trims completed stages to the ones before the target", () => {
    const state = empathy({
      stage: "ideate-divergent",
      completedStages: ["empathy", "define"],
      messagesInStage: 4,
    });
    expect(canGoBack(state, "define")).toBe(true);
    expect(canGoBack(state, "ideate-divergent")).toBe(false);
    expect(canGoBack(state, "prototype")).toBe(false);
    const change = applyTransition(state, "empathy", "student", 900);
    expect(change.stage).toBe("empathy");
    expect(change.completedStages).toEqual([]);
    expect(change.stageHistory.at(-1)).toEqual({
      from: "ideate-divergent",
      to: "empathy",
      at: 900,
      initiatedBy: "student",
      briefVersionId: null,
      messagesInStage: 4,
    });
    expect(applyTransition(state, "define", "student", 900).completedStages).toEqual(["empathy"]);
    const pointer = { versionId: "v3", versionNumber: 3, savedAt: 1, qualifies: true };
    const withBrief = applyTransition({ ...state, brief: pointer }, "define", "student", 900);
    expect(withBrief.stageHistory.at(-1)?.briefVersionId).toBe("v3");
  });
});
