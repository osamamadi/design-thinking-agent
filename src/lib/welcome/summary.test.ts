import { describe, expect, it } from "vitest";
import type { Artifacts, Project, StageId } from "@/lib/types";
import { nextStep, shouldShowWelcome, WELCOME_AGAIN_AFTER_MS, welcomeSummary } from "./summary";

const saved = { updatedAt: 1, version: 1 };
const evidence = { source: "interviews" as const, recordedAt: 1 };
const ideas = (team: number, companion = 0) => ({
  ...saved,
  items: [
    ...Array.from({ length: team }, (_, i) => ({
      id: `i${i + 1}`,
      text: `רעיון ${i + 1}`,
      author: "team" as const,
      createdAt: 1,
    })),
    ...Array.from({ length: companion }, (_, i) => ({
      id: `c${i + 1}`,
      text: `הצעה ${i + 1}`,
      author: "companion" as const,
      createdAt: 1,
    })),
  ],
});
const project = (
  stage: StageId,
  artifacts: Artifacts = {},
  over: Partial<Pick<Project, "evidence" | "completedStages">> = {},
): Pick<Project, "stage" | "completedStages" | "artifacts" | "evidence"> => ({
  stage,
  artifacts,
  evidence: null,
  completedStages: [],
  ...over,
});

describe("nextStep: ONE line, the first missing step", () => {
  it("empathy: source, then persona, then move on", () => {
    expect(nextStep(project("empathy"))).toEqual({ key: "empathy_source" });
    expect(nextStep(project("empathy", {}, { evidence }))).toEqual({ key: "empathy_persona" });
    expect(
      nextStep(project("empathy", { persona: { ...saved, content: "נועה" } }, { evidence })),
    ).toEqual({ key: "empathy_move_on" });
  });

  it("define: a value, then the HMW, then move on", () => {
    expect(nextStep(project("define"))).toEqual({ key: "define_value" });
    const values = { ...saved, items: [{ value: "זמן", stakeholder: "סטודנטים", priority: 1 }] };
    expect(nextStep(project("define", { values }))).toEqual({ key: "define_hmw" });
    const problem = { ...saved, hmw: "איך נוכל", mainValue: "זמן", stakeholder: "סטודנטים" };
    expect(nextStep(project("define", { values, problem }))).toEqual({ key: "define_move_on" });
  });

  it("divergent and convergent carry have / need", () => {
    expect(nextStep(project("ideate-divergent", { ideas: ideas(3) }))).toEqual({
      key: "divergent_more_ideas",
      params: { have: 3, need: 8 },
    });
    expect(nextStep(project("ideate-divergent", { ideas: ideas(4, 4) }))).toEqual({
      key: "divergent_move_on",
    });
    expect(nextStep(project("ideate-convergent"))).toEqual({
      key: "convergent_rate",
      params: { have: 0, need: 3 },
    });
  });

  it("prototype and test", () => {
    expect(nextStep(project("prototype"))).toEqual({ key: "prototype_describe" });
    expect(nextStep(project("test"))).toEqual({ key: "test_questions" });
  });
});

describe("welcomeSummary", () => {
  it("lists the done stages and the checks from saved data only", () => {
    const summary = welcomeSummary(
      project(
        "ideate-divergent",
        { persona: { ...saved, content: "נועה" }, ideas: ideas(2) },
        { evidence, completedStages: ["empathy", "define"] },
      ),
    );
    expect(summary).toEqual({
      stage: "ideate-divergent",
      doneStages: ["empathy", "define"],
      checks: [
        { key: "persona", done: true },
        { key: "problem", done: false },
        { key: "ideas", done: false, progress: { have: 2, need: 8 } },
        { key: "chosen", done: false },
        { key: "wireframe", done: false },
      ],
      next: { key: "divergent_more_ideas", params: { have: 2, need: 8 } },
    });
  });
});

describe("shouldShowWelcome", () => {
  const now = 10_000_000;
  it("never on a first visit", () => {
    expect(shouldShowWelcome({ previousSeenAt: null, now, shownThisSession: false })).toBe(false);
  });
  it("once per browser session, again after 20 minutes away", () => {
    expect(shouldShowWelcome({ previousSeenAt: now - 1000, now, shownThisSession: false })).toBe(
      true,
    );
    expect(shouldShowWelcome({ previousSeenAt: now - 1000, now, shownThisSession: true })).toBe(
      false,
    );
    expect(
      shouldShowWelcome({
        previousSeenAt: now - WELCOME_AGAIN_AFTER_MS - 1,
        now,
        shownThisSession: true,
      }),
    ).toBe(true);
  });
});
