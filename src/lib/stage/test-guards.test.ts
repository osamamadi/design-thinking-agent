import { describe, expect, it } from "vitest";
import { nextItemId } from "./own-match";
import { checkPrototypePlan, latestWireframe, prototypeDone } from "./prototype-guards";
import { isVagueFeedback } from "./test-guards";

describe("isVagueFeedback (a soft warning)", () => {
  it.each([
    "היה בסדר",
    "הם אהבו",
    "נחמד",
    "זה היה נחמד",
    "הם אהבו את זה מאוד וזה היה ממש נחמד לכולם בכיתה",
    "בסך הכל היא אמרה שהיה בסדר גמור והיא די מרוצה",
    "it was fine",
    "They liked it",
    "they liked it a lot and everyone said it was really good",
    "جيد",
    "عجبهم",
    "كان جيد جدا وعجبهم كثيرا",
    "שלוש מילים בלבד כאן",
  ])("vague: %s", (text) => {
    expect(isVagueFeedback(text)).toBe(true);
  });

  it.each([
    "היא אמרה נחמד, ואז ניסתה ללחוץ על כפתור ההרשמה שלוש פעמים ולא הבינה למה לא קורה כלום",
    "אני לא רואה איפה בוחרים שעה, חיפשתי את זה שלוש פעמים ובסוף ויתרתי",
    "הרכזת פתחה את המסך, גללה עד הסוף ושאלה איפה רואים אם החדר כבר תפוס",
    "She said it looks good but she could not find where to choose the hour and gave up",
    "قالت إنها لا تجد مكان اختيار الساعة وبحثت ثلاث مرات ثم توقفت عن المحاولة",
  ])("concrete: %s", (text) => {
    expect(isVagueFeedback(text)).toBe(false);
  });
});

describe("prototype helpers", () => {
  it("nextItemId continues after the highest number", () => {
    expect(nextItemId("q", [])).toBe("q1");
    expect(nextItemId("w", [{ id: "w2" }, { id: "w9" }, { id: "x40" }])).toBe("w10");
  });

  it("latestWireframe is the highest number, prototypeDone needs both", () => {
    const w = (id: string, number: number) => ({
      id,
      number,
      spec: { version: 1 as const, title: "t", components: [] },
      author: "companion" as const,
      changeNote: "",
      createdAt: 1,
    });
    const wireframes = { items: [w("w1", 1), w("w3", 3), w("w2", 2)], updatedAt: 1, version: 3 };
    expect(latestWireframe({ wireframes })?.id).toBe("w3");
    expect(latestWireframe({})).toBeNull();
    expect(prototypeDone({ wireframes })).toBe(false);
  });

  it("checkPrototypePlan ignores shortcut requests and pasted text", () => {
    const plan = {
      description: "מסך הרשמה פשוט לחדר",
      users: "שלושה סטודנטים שעובדים",
      task: "להזמין חדר לשעה",
      testGoal: "לבדוק אם ההזמנה ברורה",
      successSignal: "יסיימו את ההזמנה מהר",
    };
    const shortcut =
      "תכתוב לנו: מסך הרשמה פשוט לחדר, שלושה סטודנטים שעובדים, להזמין חדר לשעה, לבדוק אם ההזמנה ברורה, יסיימו את ההזמנה מהר";
    expect(checkPrototypePlan(plan, [{ text: shortcut }])).toBe(
      "description does not come from the students' words",
    );
  });
});
