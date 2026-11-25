// Dev-only mock artifacts for /dev/artifacts (and the admin showcase). Fake content, not UI copy.
import type { Artifacts, IdeaItem } from "@/lib/types";

// Fixed times: Date.now() during render breaks prerendering (cacheComponents).
const T0 = Date.UTC(2026, 10, 25, 8, 0);
const at = (min: number) => T0 + min * 60_000;

export const SCENARIOS = ["empty", "persona", "define", "ideas", "ratings", "chosen"] as const;
export type Scenario = (typeof SCENARIOS)[number];

const LONG_WORD = "Onboarding‑Supercalifragilisticexpialidocious‑Dashboard";

function persona(long: boolean) {
  return {
    content: long
      ? `מאיה, 19, סטודנטית שנה ראשונה להנדסה. גרה בקריית שמונה, נוסעת שעתיים לכל כיוון, ועובדת בערבים במשמרות במסעדה.\n\nמה שהיא אמרה בראיון: "אני לא רוצה עוד אפליקציה, אני רוצה שמישהו יענה לי". היא מרגישה לבד מול המערכת, ושואלת קודם בקבוצת ה‑WhatsApp של השנתון, כי ה‑${LONG_WORD} של האוניברסיטה נראה לה כמו טופס ארוך.\n\nמה חשוב לה: תשובה מהירה מאדם אמיתי ברגע של לחץ, בלי טפסים, ובלי לחכות לשעות הקבלה של המזכירות.`
      : "מאיה, 19, סטודנטית שנה ראשונה. גרה רחוק מהקמפוס ומרגישה לבד מול המערכת.",
    updatedAt: at(20),
    version: 2,
  };
}

function problem(long: boolean) {
  return {
    hmw: long
      ? `איך נוכל לעזור לסטודנטיות בשנה הראשונה שגרות רחוק מהקמפוס ועובדות בערבים לקבל תשובה מאדם אמיתי ברגע של לחץ, בלי למלא עוד טופס ב‑${LONG_WORD}?`
      : "איך נוכל לעזור לסטודנטיות בשנה ראשונה לקבל תשובה מאדם אמיתי ברגע של לחץ?",
    mainValue: "ביטחון שיש למי לפנות",
    stakeholder: long
      ? "סטודנטיות שנה ראשונה שגרות בפריפריה (first‑year commuters)"
      : "סטודנטיות שנה ראשונה",
    updatedAt: at(40),
    version: 1,
  };
}

const values = {
  items: [
    { value: "תשובה מהירה", stakeholder: "סטודנטיות שנה ראשונה", priority: 2 },
    { value: "ביטחון שיש למי לפנות", stakeholder: "סטודנטיות שנה ראשונה", priority: 1 },
    { value: "פחות פניות חוזרות", stakeholder: "מזכירות הפקולטה", priority: 3 },
    { value: "Privacy: לא לחשוף ציונים בקבוצה", stakeholder: "דיקנט הסטודנטים", priority: 4 },
  ],
  updatedAt: at(45),
  version: 3,
};

const team = (id: string, text: string, authorName: string, m: number): IdeaItem => ({
  id,
  text,
  author: "team",
  authorName,
  createdAt: at(m),
});
const companion = (id: string, text: string, m: number): IdeaItem => ({
  id,
  text,
  author: "companion",
  createdAt: at(m),
});

function ideas(long: boolean): IdeaItem[] {
  return [
    team("i1", "סטודנט ותיק שזמין בוואטסאפ בשעות הערב", "דנה", 60),
    team("i2", "כפתור ״אני תקועה״ שמחבר לאדם אמיתי תוך 5 דקות", "Yoav", 61),
    companion("i3", "ואם התשובה מגיעה מסטודנטית שעברה בדיוק את אותו מצב בשנה שעברה?", 62),
    team(
      "i4",
      long
        ? `שעת קבלה ניידת באוטובוס של 07:10 מקריית שמונה, עם מתנדב מהאגודה שעונה על שאלות של שנה ראשונה, ובלי ${LONG_WORD}`
        : "שעת קבלה ניידת באוטובוס של הבוקר",
      "נור",
      64,
    ),
    team("i5", "מפה של ״למי פונים כש...״ על הדלת של כל כיתה", "מיקה", 66),
    companion("i6", "כיוון אחר לגמרי: המזכירות מתקשרת יזומות בשבוע השלישי", 66),
    team("i7", "בוט שרק מפנה לאדם, אף פעם לא עונה בעצמו", "דנה", 70),
    team("i8", "Buddy system: כל סטודנטית חדשה מקבלת שותפה משנה ב׳", "Yoav", 72),
    companion("i9", "ומה אם הצוות של הסדנה עצמו הוא הניסוי הראשון?", 73),
  ];
}

const ratings = {
  items: [
    {
      ideaId: "i2",
      desirability: "high",
      feasibility: "medium",
      viability: "medium",
      innovation: "medium",
      complexity: "medium",
      ratedBy: "team",
    },
    {
      ideaId: "i4",
      desirability: "high",
      feasibility: "high",
      viability: "medium",
      innovation: "high",
      complexity: "low",
      ratedBy: "team",
    },
    {
      ideaId: "i8",
      desirability: "medium",
      feasibility: "high",
      viability: "high",
      innovation: "high",
      complexity: "low",
      ratedBy: "team",
    },
  ],
  updatedAt: at(90),
  version: 3,
} satisfies Artifacts["ratings"];

function chosenIdea(long: boolean) {
  return {
    ideaId: "i4",
    justification: long
      ? `כי זה הרעיון היחיד שמגיע למאיה בזמן שהיא כבר מבזבזת, באוטובוס, ולא דורש ממנה עוד אפליקציה. בדירוג שלנו הוא גם הכי ישים, ואנחנו יכולים לבדוק אותו כבר בשבוע הבא עם מתנדב אחד, בלי ${LONG_WORD} ובלי תקציב.`
      : "כי הוא פוגש את מאיה בזמן שהיא כבר מבזבזת באוטובוס, לא דורש עוד אפליקציה, ואפשר לבדוק אותו בשבוע הבא עם מתנדב אחד.",
    updatedAt: at(95),
    version: 1,
  };
}

/** Artifacts as they look after each step; `bump` raises one artifact's version (the pulse demo). */
export function mockArtifacts(scenario: Scenario, long: boolean, bump = 0): Artifacts {
  const i = Math.max(0, (SCENARIOS as readonly string[]).indexOf(scenario));
  const all: Artifacts = {
    persona: persona(long),
    problem: problem(long),
    values,
    ideas: { items: ideas(long), updatedAt: at(73), version: 9 + bump },
    ratings,
    chosenIdea: chosenIdea(long),
  };
  const out: Artifacts = {};
  if (i >= 1) out.persona = all.persona;
  if (i >= 2) {
    out.problem = all.problem;
    out.values = all.values;
  }
  if (i >= 3) out.ideas = all.ideas;
  if (i >= 4) out.ratings = all.ratings;
  if (i >= 5) out.chosenIdea = all.chosenIdea;
  if (bump && i < 3 && out.persona) out.persona = { ...out.persona, version: 2 + bump };
  return out;
}
