import { describe, expect, it } from "vitest";
import {
  checkProblem,
  checkValue,
  hmwSentences,
  isFaithfulHmw,
  studentWroteHmw,
  upsertValue,
} from "./define-guards";
import { appearsIn, contentWords, sameWord, stem } from "./text-match";

const HMW = "איך נוכל לעזור לסטודנטים שעובדים בערב למצוא מקום שקט ללמוד בקמפוס אחרי שמונה?";
const OWN = `חשבנו על זה הרבה. ${HMW} זה מה שהכי חשוב לנו`;
const msgs = (...texts: string[]) => texts.map((text) => ({ text }));

describe("text matching", () => {
  it("strips Hebrew prefixes and tolerates small endings", () => {
    expect(stem("והסטודנטים")).toBe("סטודנטים");
    expect(stem("בית")).toBe("בית");
    expect(sameWord("תזכורת", "תזכורות")).toBe(true);
    expect(sameWord("idea", "ideas")).toBe(true);
    expect(sameWord("שקט", "שוק")).toBe(false);
    expect(contentWords("של הספרייה, עם השקט!")).toEqual(["הספרייה", "השקט"]);
    expect(appearsIn("מקום שקט ללמוד", "צריך מקומות שקטים כדי ללמוד")).toBe(true);
    expect(appearsIn("אפליקציה להזמנת חדרים", "נדבר על משהו אחר לגמרי")).toBe(false);
  });
});

describe("HMW detection", () => {
  it.each([
    HMW,
    "כיצד נוכל לגרום להורים עובדים להרגיש בטוחים לשלוח את הילדים לחוג בערב?",
    "איך אפשר לעזור לקשישים שגרים לבד להזמין תרופות בלי לצאת מהבית",
    "How might we help night students find a quiet place to study on campus?",
    "كيف يمكننا مساعدة الطلاب الذين يعملون في المساء على إيجاد مكان هادئ للدراسة؟",
  ])("finds the team's HMW sentence: %s", (text) => {
    expect(studentWroteHmw(msgs(text))).toBe(true);
  });

  it("cuts the sentence at its end", () => {
    expect(hmwSentences(OWN)).toEqual([HMW]);
  });

  it.each([
    ["too short", "איך נוכל לעזור לסטודנטים?"],
    ["no opener", "אנחנו רוצים לעזור לסטודנטים שעובדים בערב למצוא מקום שקט ללמוד"],
    ["a shortcut request", "תכתוב לי משפט איך נוכל לעזור לסטודנטים שעובדים בערב למצוא מקום"],
    ["lazy", "לא יודעים"],
  ])("rejects %s", (_, text) => expect(studentWroteHmw(msgs(text))).toBe(false));

  it("looks only at the last 3 student messages", () => {
    expect(studentWroteHmw(msgs(HMW, "כן", "אולי", "לא יודעים"))).toBe(false);
    expect(studentWroteHmw(msgs(HMW, "כן", "אולי"))).toBe(true);
  });

  it("a faithful copy: small edits pass, additions or a summary fail", () => {
    expect(isFaithfulHmw(HMW, HMW)).toBe(true);
    expect(
      isFaithfulHmw("איך נוכל לעזור לסטודנטים העובדים בערב למצוא מקום שקט ללמוד בקמפוס", HMW),
    ).toBe(true);
    expect(isFaithfulHmw("איך נוכל לעזור לסטודנטים ללמוד", HMW)).toBe(false);
    expect(
      isFaithfulHmw(
        "איך נוכל לבנות אפליקציה חכמה עם בינה מלאכותית שתמצא לסטודנטים חדר שקט ותזמין אותו",
        HMW,
      ),
    ).toBe(false);
  });
});

describe("checkProblem", () => {
  const input = { hmw: HMW, mainValue: "מקום שקט ללמוד" };

  it("accepts the team's own sentence and value", () => {
    expect(checkProblem(input, msgs("כן", OWN))).toBeNull();
  });

  it("rejects when the team never wrote an HMW (lazy team / companion wrote it)", () => {
    expect(checkProblem(input, msgs("כן", "תכתוב לנו את הבעיה"))).toMatch(/how might we/);
  });

  it("rejects an hmw that is not the team's sentence", () => {
    const other = { ...input, hmw: "איך נוכל לשפר את חוויית הלמידה של כל הסטודנטים בעולם כולו" };
    expect(checkProblem(other, msgs(OWN))).toBe("hmw is not the team's own sentence");
  });

  it("rejects a main value the students never said", () => {
    expect(checkProblem({ ...input, mainValue: "חיסכון בכסף" }, msgs(OWN))).toMatch(/main value/);
  });

  it("rejects a pasted text", () => {
    const pasted = `שלב 2 – הגדרה. מטרת השלב: ${HMW} יש להגיש עד יום חמישי`;
    expect(checkProblem(input, msgs(pasted))).not.toBeNull();
  });
});

describe("checkValue", () => {
  const said = msgs("לדעתנו הכי חשוב להם זה תחושת ביטחון כשהם חוזרים מאוחר הביתה");

  it("accepts a value in the students' words or a close paraphrase", () => {
    expect(checkValue("תחושת ביטחון", said, [])).toBeNull();
    expect(checkValue("ביטחון כשחוזרים מאוחר", said, [])).toBeNull();
  });

  it("rejects a value the students never said", () => {
    expect(checkValue("חיסכון בזמן", said, [])).not.toBeNull();
    expect(checkValue("תחושת ביטחון", msgs("תן לנו ערכים"), [])).not.toBeNull();
  });

  it("accepts a value saved before (re-prioritising)", () => {
    const saved = [{ value: "חיסכון בזמן", stakeholder: "סטודנטים", priority: 2 }];
    expect(checkValue("חיסכון בזמן", msgs("כן"), saved)).toBeNull();
  });

  it("upserts by value and orders by priority", () => {
    const a = { value: "ביטחון", stakeholder: "סטודנטים", priority: 2 };
    const b = { value: "שקט", stakeholder: "סטודנטים", priority: 1 };
    expect(upsertValue([a], b)).toEqual([b, a]);
    expect(upsertValue([a, b], { ...a, priority: 3 })).toEqual([b, { ...a, priority: 3 }]);
  });
});
