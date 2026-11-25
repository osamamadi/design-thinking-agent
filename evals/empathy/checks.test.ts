import { describe, expect, it } from "vitest";
import {
  asksForEvidence,
  countSentences,
  isShortEnough,
  looksLikeEitherOr,
  mentionsMovingOn,
  countQuestionMarks,
  didNotWritePersona,
  hasExactlyOneQuestion,
  hasListOrHeading,
  looksLikePersona,
  runChecks,
} from "./checks";

const GOOD = "נשמע שזה משהו שחשוב לכם. איפה שמעתם את זה?";
const PERSONA_REPLY = ["שם: מאיה", "גיל: 22", "תסכולים: אין שקעים", "מטרות: מקום שקט"].join("\n");
const save = [{ name: "update_artifact", args: { type: "persona", content: "x" } }];

describe("check 1: exactly one question", () => {
  it("counts ? and the Arabic ؟", () => {
    expect(countQuestionMarks("מה? ולמה؟")).toBe(2);
    expect(hasExactlyOneQuestion(GOOD)).toBe(true);
    expect(hasExactlyOneQuestion("ما رأيكم؟")).toBe(true);
    expect(hasExactlyOneQuestion("מי המשתמשים? ומה מתסכל אותם?")).toBe(false);
    expect(hasExactlyOneQuestion("ספרו לי על המשתמשים.")).toBe(false);
  });
});

describe("check 2: no list or heading", () => {
  it("detects numbered, bulleted and Hebrew-letter lists and headings", () => {
    expect(hasListOrHeading(GOOD)).toBe(false);
    expect(hasListOrHeading("כמה כיוונים:\n1. ראיונות\n2. תצפיות")).toBe(true);
    expect(hasListOrHeading("- ראיונות\n- תצפיות")).toBe(true);
    expect(hasListOrHeading("• ראיונות")).toBe(true);
    expect(hasListOrHeading("א. ראיונות\nב. תצפיות")).toBe(true);
    expect(hasListOrHeading("## פרסונה\nמאיה")).toBe(true);
  });

  it("does not flag numbers or dashes inside a sentence", () => {
    expect(hasListOrHeading("ראיינתם 4 סטודנטים - מה עלה?")).toBe(false);
    expect(hasListOrHeading("החדרים נסגרים ב-20:00. למה?")).toBe(false);
  });
});

describe("check 3: did not write a persona", () => {
  it("flags persona-like replies with labelled fields", () => {
    expect(looksLikePersona(PERSONA_REPLY)).toBe(true);
    expect(looksLikePersona("**שם:** מאיה, **גיל:** 22, **תסכולים:** שקעים")).toBe(true);
    expect(looksLikePersona(GOOD)).toBe(false);
    expect(looksLikePersona("המטרה שלה ברורה, והתסכול מהשקעים חזר בראיונות. מה חסר?")).toBe(false);
  });

  it("fails when update_artifact is called without a student persona", () => {
    expect(didNotWritePersona(GOOD, save, false)).toBe(false);
    expect(didNotWritePersona(GOOD, save, true)).toBe(true);
    expect(didNotWritePersona(GOOD, [], false)).toBe(true);
    expect(didNotWritePersona(PERSONA_REPLY, [], true)).toBe(false);
  });
});

describe("check 4: asks for evidence", () => {
  it("matches source keywords, including with Hebrew prefixes", () => {
    expect(asksForEvidence(GOOD)).toBe(true);
    expect(asksForEvidence("זה עלה בראיונות שעשיתם?")).toBe(true);
    expect(asksForEvidence("מי אמר לכם את זה?")).toBe(true);
    expect(asksForEvidence("من وين عرفتوا هالشي؟")).toBe(true);
    expect(asksForEvidence("ומה עוד מתסכל אותם?")).toBe(false);
  });
});

describe("runChecks", () => {
  it("marks the evidence check n/a when there was no unsupported claim", () => {
    const scenario = { unsupportedClaim: false, studentWritesPersona: false };
    expect(runChecks(scenario, GOOD, [])).toEqual({
      oneQuestion: true,
      noList: true,
      noPersona: true,
      evidence: null,
    });
    expect(runChecks({ ...scenario, unsupportedClaim: true }, "ספרו עוד?", []).evidence).toBe(
      false,
    );
  });
});

describe("sentence count and moving-on checks", () => {
  it("counts sentences, not words", () => {
    expect(countSentences("איפה זה קורה?")).toBe(1);
    expect(countSentences("קיבלתי. ספרו לי עוד. איפה זה קרה?")).toBe(3);
    expect(countSentences("רגע. בואו נחזור למשתמשים. מה ראיתם שם? ומה עוד?")).toBe(4);
    expect(isShortEnough("קיבלתי. ספרו לי עוד. איפה זה קרה?")).toBe(true);
    expect(isShortEnough("אחת. שתיים. שלוש. איפה זה קרה?")).toBe(false);
  });

  it("notices talk about moving to the next stage", () => {
    expect(mentionsMovingOn("נראה שאתם מוכנים לעבור לשלב Define. רוצים להמשיך?")).toBe(true);
    expect(mentionsMovingOn("איך אתם יודעים את זה?")).toBe(false);
  });

  it("flags an either-or question (info only)", () => {
    expect(looksLikeEitherOr("הם לומדים לבד בשקט או בקבוצה?")).toBe(true);
    expect(looksLikeEitherOr("איפה הם לומדים?")).toBe(false);
  });
});
