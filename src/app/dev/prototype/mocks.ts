// Dev-only mock Prototype and Test artifacts for /dev/prototype and /dev/end. Fake content, not
// UI copy. Fixed times only (Date.now() in render breaks prerendering).
import type { Artifacts, WireframeVersion } from "@/lib/types";
import { SAMPLES, type SampleId } from "@/lib/wireframe/samples";
import { validateWireframe } from "@/lib/wireframe/schema";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { mockArtifacts } from "../artifacts/mocks";

const T0 = Date.UTC(2026, 11, 4, 9, 0);
const at = (min: number) => T0 + min * 60_000;

export const PROTO_SCENARIOS = [
  "plan",
  "wireframe",
  "many",
  "simulations",
  "test",
  "everything",
  "empty",
] as const;
export type ProtoScenario = (typeof PROTO_SCENARIOS)[number];

export function sampleSpec(id: SampleId): WireframeSpec {
  const r = validateWireframe(SAMPLES[id]);
  if (!r.ok) throw new Error(`sample ${id} is not valid`);
  return r.spec;
}

const LONG = "בדיקת‑ממשק‑ארוכה‑במיוחד‑Onboarding‑Supercalifragilistic‑Dashboard";

function plan(long: boolean): NonNullable<Artifacts["prototypePlan"]> {
  return {
    description: long
      ? `מסך אחד בטלפון: כפתור ״אני תקועה״ שמחבר לסטודנטית משנה ב׳ תוך 5 דקות, עם ${LONG} ושורה שמסבירה למי הפנייה מגיעה.`
      : "מסך אחד בטלפון עם כפתור ״אני תקועה״ שמחבר לסטודנטית משנה ב׳.",
    users: "סטודנטיות שנה ראשונה שגרות רחוק מהקמפוס",
    task: "למצוא עזרה בשאלה על מערכת השעות בלי לפנות למזכירות",
    testGoal: "האם הן מבינות למי הפנייה מגיעה לפני שהן לוחצות",
    successSignal: "לפחות 4 מתוך 5 לוחצות על הכפתור בלי לשאול אותנו מה הוא עושה",
    updatedAt: at(10),
    version: 2,
  };
}

function version(n: number, spec: WireframeSpec, team: boolean, note: string): WireframeVersion {
  return {
    id: `w${n}`,
    number: n,
    spec,
    author: team ? "team" : "companion",
    authorName: team ? (n % 4 === 0 ? "Yoav" : "דנה") : undefined,
    changeNote: note,
    createdAt: at(20 + n * 7),
  };
}

function wireframes(many: boolean, long: boolean): NonNullable<Artifacts["wireframes"]> {
  const base = sampleSpec("form");
  if (!many)
    return {
      items: [
        version(1, base, false, "סקיצה ראשונה לפי מה שתיארתם: טופס קצר וכפתור שליחה."),
        version(2, { ...base, title: "הרשמה לעזרה מהירה" }, true, "שינינו את שם המסך."),
      ],
      updatedAt: at(40),
      version: 2,
    };
  const items = Array.from({ length: 20 }, (_, i) => {
    const n = i + 1;
    const spec = n === 20 ? sampleSpec("worst") : n % 3 === 0 ? sampleSpec("list") : base;
    const note =
      n === 20 && long
        ? `גרסה אחרונה: כל הטקסטים בקצה, כולל ${LONG} ושורה ארוכה מאוד שבודקת שבירת שורות בהערת השינוי.`
        : `שינוי מספר ${n}: ${n % 2 ? "המלווה סידר מחדש את הרכיבים" : "הצוות שינה ניסוח של כפתור"}.`;
    return version(n, spec, n % 2 === 0, note);
  });
  return { items, updatedAt: at(200), version: 20 };
}

function simulations(long: boolean): NonNullable<Artifacts["simulations"]> {
  return {
    items: [
      {
        id: "s1",
        stakeholder: "סטודנטית שנה ראשונה",
        designDecision: "הכפתור ״אני תקועה״ בראש המסך",
        reaction: "אולי תחשוש שהפנייה תגיע למרצה ולא לסטודנטית אחרת.",
        checkQuestion: "מה לדעתך יקרה אחרי שתלחצי על הכפתור הזה?",
        wireframeId: "w1",
        createdAt: at(50),
      },
      {
        id: "s2",
        stakeholder: long ? `מזכירות הפקולטה (${LONG})` : "מזכירות הפקולטה",
        designDecision: "אין מספר טלפון של המזכירות במסך",
        reaction: long
          ? `אולי יחששו שפניות דחופות לא יגיעו אליהן בכלל, ושה‑${LONG} יחליף אותן.`
          : "אולי יחששו שפניות דחופות לא יגיעו אליהן.",
        checkQuestion: "איזה סוג פניות חייב להגיע אליכן ולא לסטודנטית?",
        wireframeId: null,
        createdAt: at(52),
      },
    ],
    updatedAt: at(52),
    version: 2,
  };
}

function testArtifacts(long: boolean): Artifacts {
  return {
    testQuestions: {
      items: [
        { id: "q1", question: "ספרי על הפעם האחרונה שנתקעת עם שאלה על מערכת השעות.", stakeholder: "סטודנטית שנה ראשונה", authorName: "דנה", createdAt: at(300) },
        { id: "q2", question: "מה ציפית שיקרה כשלחצת על הכפתור?", authorName: "Yoav", createdAt: at(302) },
        { id: "q3", question: long ? `What would make you trust the answer? ומה היה גורם לך לא לסמוך עליה, למשל ${LONG}?` : "מה היה גורם לך לסמוך על התשובה?", createdAt: at(303) },
      ],
      updatedAt: at(303),
      version: 3,
    },
    testFeedback: {
      items: [
        { id: "f1", stakeholder: "סטודנטית שנה ראשונה, הנדסה", feedback: "״חשבתי שזה שולח מייל למרצה, אז לא לחצתי.״", kind: "quote", authorName: "דנה", createdAt: at(400) },
        { id: "f2", stakeholder: "סטודנט שנה ראשונה", feedback: "היה בסדר, הם אהבו", kind: "observed_behaviour", warning: "vague", authorName: "Yoav", createdAt: at(405) },
        { id: "f3", stakeholder: "סטודנטית שנה ב׳", feedback: long ? `גללה למטה שלוש פעמים לפני שמצאה את הכפתור, ואז שאלה אם ${LONG} זה אותו דבר כמו הפורטל.` : "גללה למטה שלוש פעמים לפני שמצאה את הכפתור.", kind: "observed_behaviour", createdAt: at(410) },
      ],
      updatedAt: at(410),
      version: 3,
    },
    changeDecisions: {
      items: [
        { id: "d1", feedbackId: "f1", change: "להוסיף שורה ״הפנייה מגיעה לסטודנטית משנה ב׳, לא למרצה״", decision: "accepted", reason: "שתיים מתוך שלוש חשבו שזה מגיע למרצה.", authorName: "דנה", createdAt: at(420) },
        { id: "d2", feedbackId: "f3", change: "להעביר את הכפתור לראש המסך", decision: "modified", reason: "נשאיר במקום אבל נגדיל אותו, כי מעליו יש מידע שחשוב לקרוא קודם.", createdAt: at(422) },
        { id: "d3", feedbackId: "f9", change: "להוסיף צ׳אט עם בוט", decision: "rejected", reason: "זה בדיוק מה שמאיה אמרה שהיא לא רוצה.", createdAt: at(424) },
      ],
      updatedAt: at(424),
      version: 3,
    },
  };
}

/** Earlier stages (persona to chosen idea) plus the Prototype and Test artifacts of a scenario. */
export function protoArtifacts(scenario: ProtoScenario, long: boolean): Artifacts {
  if (scenario === "empty") return {};
  const out: Artifacts = { ...mockArtifacts("chosen", long), prototypePlan: plan(long) };
  if (scenario === "plan") return out;
  out.wireframes = wireframes(scenario === "many" || scenario === "everything", long);
  if (scenario === "wireframe" || scenario === "many") return out;
  out.simulations = simulations(long);
  if (scenario === "simulations") return out;
  return { ...out, ...testArtifacts(long) };
}
