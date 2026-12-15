import { describe, expect, it } from "vitest";
import { he } from "@/i18n/he";
import { welcome } from "@/i18n/welcome.he";
import type { ArtifactType } from "@/lib/types";
import { nextStepText, progressText, sinceLine, sinceText } from "./text";

describe("nextStepText", () => {
  it("returns the fixed text for a plain key", () => {
    expect(nextStepText({ key: "define_hmw" })).toBe("לנסח ״איך נוכל…״");
    expect(nextStepText({ key: "test_finish" })).toBe("לסיים ולראות סיכום");
  });

  it("says how many ideas are still missing (need - have)", () => {
    expect(nextStepText({ key: "divergent_more_ideas", params: { have: 3, need: 8 } })).toBe(
      "עוד 5 רעיונות",
    );
  });

  it("ignores params on keys whose text is fixed", () => {
    expect(nextStepText({ key: "convergent_rate", params: { have: 1, need: 3 } })).toBe(
      "לדרג את הרעיונות",
    );
  });

  it("has a non-empty text for every key", () => {
    for (const key of Object.keys(welcome.next) as (keyof typeof welcome.next)[]) {
      expect(nextStepText({ key, params: { have: 0, need: 8 } }).length).toBeGreaterThan(0);
    }
  });
});

describe("sinceText", () => {
  it("names the saved artifact", () => {
    expect(sinceText({ kind: "artifact", type: "persona" })).toBe("נשמרה הפרסונה");
    expect(sinceText({ kind: "artifact", type: "chosenIdea" })).toBe("נבחר רעיון");
  });

  it("uses the count for ideas", () => {
    expect(sinceText({ kind: "artifact", type: "ideas", count: 4 })).toBe("נשמרו 4 רעיונות");
    expect(sinceText({ kind: "artifact", type: "ideas", count: 1 })).toBe("נשמר רעיון אחד");
  });

  it("falls back to the generic phrase for other or missing types", () => {
    expect(sinceText({ kind: "artifact", type: "wireframes" })).toBe(welcome.savedOther);
    expect(sinceText({ kind: "artifact" })).toBe(welcome.savedOther);
  });

  it("covers every artifact type", () => {
    for (const type of Object.keys(welcome.saved) as ArtifactType[]) {
      expect(sinceText({ kind: "artifact", type, count: 2 })).toBeTruthy();
    }
  });

  it("names the stage the team moved to, or nothing without a stage", () => {
    expect(sinceText({ kind: "stage", stage: "define" })).toBe(
      `הצוות עבר לשלב ${he.stages.define.label}`,
    );
    expect(sinceText({ kind: "stage" })).toBeNull();
  });
});

describe("sinceLine", () => {
  it("is null when nothing changed", () => {
    expect(sinceLine([])).toBeNull();
    expect(sinceLine([{ kind: "stage" }])).toBeNull();
  });

  it("joins at most three phrases after the prefix", () => {
    const line = sinceLine([
      { kind: "artifact", type: "persona" },
      { kind: "artifact", type: "problem" },
      { kind: "artifact", type: "values" },
      { kind: "artifact", type: "ratings" },
    ]);
    expect(line).toBe("מאז שהייתם כאן: נשמרה הפרסונה · נשמרה הבעיה · נשמרו ערכים");
  });
});

describe("progressText", () => {
  it("formats have/need", () => {
    expect(progressText({ have: 3, need: 8 })).toBe("3/8");
  });
});
