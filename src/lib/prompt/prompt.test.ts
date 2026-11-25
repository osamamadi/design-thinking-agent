import { describe, expect, it } from "vitest";
import { STAGES } from "@/lib/types";
import { buildSystemPrompt, LAYER_SEPARATOR, type PromptFileReader } from "./build";
import { createCachedReader, readPromptFile } from "./files";
import { promptStateFor, stateBlock, type PromptState } from "./state";

const fakeFiles: Record<string, string> = {
  "base.md": "BASE LAYER",
  "guardrails.md": "GUARDRAILS LAYER",
  "stages/empathy.md": "EMPATHY LAYER",
  "stages/ideate_divergent.md": "DIVERGENT LAYER",
};
const fakeReader: PromptFileReader = async (p) => {
  const text = fakeFiles[p];
  if (text === undefined) throw new Error(`missing ${p}`);
  return text;
};

const baseState: PromptState = {
  stage: "empathy",
  intensity: "HIGH",
  questionsAnswered: 1,
  transitionReady: false,
  nextStage: "define",
  persona: null,
  evidenceRecorded: false,
  studentsWrotePersona: false,
};

describe("buildSystemPrompt", () => {
  it("layers base, guardrails, stage, artifacts, state in this order", async () => {
    const prompt = await buildSystemPrompt(
      { ...baseState, persona: "Noa, a nursing student" },
      fakeReader,
    );
    const layers = prompt.split(LAYER_SEPARATOR);
    expect(layers).toHaveLength(5);
    expect(layers[0]).toBe("BASE LAYER");
    expect(layers[1]).toBe("GUARDRAILS LAYER");
    expect(layers[2]).toBe("EMPATHY LAYER");
    expect(layers[3]).toContain("# Saved artifacts");
    expect(layers[3]).toContain("Noa, a nursing student");
    expect(layers[4]).toContain("# Current state");
    expect(layers[4]).toContain("Stage: empathy (1 of 6)");
    expect(layers[4]).toContain("Intensity: HIGH");
    expect(layers[4]).toContain("Questions answered in this stage: 1");
    expect(layers[4]).toContain("Transition conditions to define met: no");
  });

  it("omits the artifacts block when there is no persona, and uses the underscore stage file", async () => {
    const prompt = await buildSystemPrompt(
      { ...baseState, stage: "ideate-divergent", intensity: "LOW", nextStage: "ideate-convergent" },
      fakeReader,
    );
    const layers = prompt.split(LAYER_SEPARATOR);
    expect(layers).toHaveLength(4);
    expect(layers[2]).toBe("DIVERGENT LAYER");
    expect(prompt).not.toContain("Saved artifacts");
  });

  it("explains each intensity level in the state block", () => {
    const block = stateBlock(baseState);
    for (const level of ["HIGH =", "MEDIUM =", "LOW ="]) expect(block).toContain(level);
    expect(stateBlock({ ...baseState, stage: "test", nextStage: null })).toContain("last stage");
  });

  it("builds from the real prompt files for every stage", async () => {
    for (const stage of STAGES) {
      const prompt = await buildSystemPrompt({ ...baseState, stage }, readPromptFile);
      expect(prompt.split(LAYER_SEPARATOR).length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("promptStateFor", () => {
  const conv = {
    stage: "empathy" as const,
    stageHistory: [],
    completedStages: [],
    questionsAnsweredInStage: 1,
    messagesInStage: 4,
    artifacts: { persona: { content: "Noa", updatedAt: 1, version: 1 } },
    evidence: { source: "interviews" as const, recordedAt: 1 },
  };

  it("counts the current answer and checks transition conditions with it", () => {
    expect(promptStateFor(conv, true)).toEqual({
      stage: "empathy",
      intensity: "MEDIUM",
      questionsAnswered: 2,
      transitionReady: true,
      nextStage: "define",
      persona: "Noa",
      evidenceRecorded: true,
      studentsWrotePersona: false,
    });
    expect(promptStateFor(conv, false)).toMatchObject({
      intensity: "HIGH",
      questionsAnswered: 1,
      transitionReady: false,
    });
  });

  it("transition is not ready without a recorded source of information", () => {
    expect(promptStateFor({ ...conv, evidence: null }, true).transitionReady).toBe(false);
  });

  it("tells the model whether the students wrote a persona themselves", () => {
    const own =
      "מאיה היא סטודנטית שנה שנייה שעובדת בערבים בקפה ומגיעה לספרייה רק אחרי העבודה כדי ללמוד בשקט, כי בבית יש רעש של אחים קטנים והיא מתוסכלת מכך שחדרי הלימוד נסגרים מוקדם";
    expect(promptStateFor(conv, true, [own]).studentsWrotePersona).toBe(true);
    expect(promptStateFor(conv, true, ["בשקט"]).studentsWrotePersona).toBe(false);
  });

  it("ideate-divergent is LOW from the first student message", () => {
    const state = promptStateFor(
      { ...conv, stage: "ideate-divergent", questionsAnsweredInStage: 0, messagesInStage: 0 },
      false,
    );
    expect(state.intensity).toBe("LOW");
  });
});

describe("createCachedReader", () => {
  it("reads each file once, and retries after a failure", async () => {
    let calls = 0;
    let fail = true;
    const reader = createCachedReader(async (p) => {
      calls++;
      if (p === "flaky.md" && fail) throw new Error("io");
      return p;
    });
    await reader("a.md");
    await reader("a.md");
    expect(calls).toBe(1);
    await expect(reader("flaky.md")).rejects.toThrow("io");
    fail = false;
    expect(await reader("flaky.md")).toBe("flaky.md");
  });

  it("refuses paths outside prompts/", async () => {
    await expect(readPromptFile("../package.json")).rejects.toThrow();
  });
});
