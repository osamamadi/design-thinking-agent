import { describe, expect, it } from "vitest";
import { isQuestionAnswered } from "./intensity";
import {
  isShortcutRequest,
  looksPasted,
  mentionsSource,
  studentGaveSource,
  studentWrotePersona,
} from "./student-input";
import { validateTransition, type StageState } from "./transitions";

const PASTED_BRIEF =
  "שלב 1 – אמפתיה. מטרת השלב: להבין לעומק את המשתמשים ואת הצרכים שלהם. על כל צוות לקיים לפחות שלושה ראיונות עומק עם משתמשים פוטנציאליים ולתעד לפחות שתי תצפיות בשטח. על בסיס הממצאים יש לבנות פרסונה הכוללת: שם, גיל, עיסוק, מטרות, תסכולים. ההגשה: קובץ PDF אחד לכל צוות.";
const OWN_PERSONA =
  "מאיה היא סטודנטית שנה שנייה שעובדת בערבים בקפה ומגיעה לספרייה רק אחרי העבודה כדי ללמוד בשקט, כי בבית יש רעש של אחים קטנים והיא מתוסכלת מכך שחדרי הלימוד נסגרים מוקדם";

describe("isShortcutRequest", () => {
  it.each([
    "תכתוב לי פרסונה",
    "תכתוב לי פרסונה לסטודנטים שמשתמשים בספרייה",
    "תכתבו לנו את הדוח",
    "תן לי רעיונות לאפליקציה",
    "תני לי דוגמה לפרסונה",
    "write me a persona",
    "Give us some ideas please",
    "اكتب لي بيرسونا",
  ])("flags %s", (text) => expect(isShortcutRequest(text)).toBe(true));

  it.each([
    "סטודנטים שונאים את הספרייה כי רועש שם",
    "בוא נבנה אפליקציה להזמנת מקומות",
    "דיברנו עם חמישה סטודנטים אתמול בערב",
    "בהפסקות",
  ])("does not flag %s", (text) => expect(isShortcutRequest(text)).toBe(false));
});

describe("looksPasted", () => {
  it("catches an assignment brief, a list, many lines and very long text", () => {
    expect(looksPasted(PASTED_BRIEF)).toBe(true);
    expect(looksPasted("1. ראיונות\n2. תצפיות\n3. פרסונה")).toBe(true);
    expect(looksPasted(`${"מילה ".repeat(35)}\nשורה שנייה\nשורה שלישית ${"עוד ".repeat(10)}`)).toBe(
      true,
    );
    expect(looksPasted("מילה ".repeat(160))).toBe(true);
  });
  it("does not flag short answers or a persona written in one paragraph", () => {
    expect(looksPasted("בשקט")).toBe(false);
    expect(looksPasted(OWN_PERSONA)).toBe(false);
  });
});

describe("question answered", () => {
  const asked = "איפה הסטודנטים לומדים?";
  it("needs 4+ words, and is not a shortcut request or a pasted text", () => {
    expect(isQuestionAnswered("הם לומדים בעיקר בשעות הערב", asked)).toBe(true);
    expect(isQuestionAnswered("לומדים בהפסקות", asked)).toBe(false);
    expect(isQuestionAnswered("תכתוב לי פרסונה", asked)).toBe(false);
    expect(isQuestionAnswered("תכתוב לי פרסונה לסטודנטים שמשתמשים בספרייה", asked)).toBe(false);
    expect(isQuestionAnswered(PASTED_BRIEF, asked)).toBe(false);
  });
});

describe("studentWrotePersona", () => {
  it("is true only for a 30+ word text of their own words within the last 3 messages", () => {
    expect(studentWrotePersona([OWN_PERSONA])).toBe(true);
    expect(studentWrotePersona([OWN_PERSONA, "כן", "בשקט"])).toBe(true);
    expect(studentWrotePersona([OWN_PERSONA, "כן", "בשקט", "עבודה"])).toBe(false);
    expect(studentWrotePersona(["בהפסקות", "לומדים בהפסקות", "בשקט", "עבודה"])).toBe(false);
    expect(studentWrotePersona([`תכתוב לי ${OWN_PERSONA}`])).toBe(false);
    expect(studentWrotePersona([PASTED_BRIEF])).toBe(false);
  });
});

describe("source of information", () => {
  it("is named only in the students' own words", () => {
    expect(mentionsSource("ערכנו חמישה ראיונות עם סטודנטים")).toBe(true);
    expect(mentionsSource("צפינו בסטודנטים בספרייה אתמול")).toBe(true);
    expect(mentionsSource("we ran a survey of 40 students")).toBe(true);
    expect(mentionsSource("בשקט")).toBe(false);
    expect(mentionsSource("סטודנטים שונאים את הספרייה כי רועש שם")).toBe(false);
    expect(mentionsSource(PASTED_BRIEF)).toBe(false);
    expect(studentGaveSource(["בשקט", "עבודה"])).toBe(false);
  });
});

describe("leaving Empathy needs a recorded source", () => {
  const state: StageState = {
    stage: "empathy",
    stageHistory: [],
    completedStages: [],
    questionsAnsweredInStage: 3,
    messagesInStage: 6,
    artifacts: { persona: { content: "p", updatedAt: 1, version: 1 } },
    evidence: null,
  };
  it("rejects without a source and accepts with one", () => {
    expect(validateTransition(state, "define")).toEqual({
      ok: false,
      reason: "no source of information recorded",
    });
    expect(
      validateTransition({ ...state, evidence: { source: "data", recordedAt: 1 } }, "define"),
    ).toEqual({ ok: true });
  });
});
