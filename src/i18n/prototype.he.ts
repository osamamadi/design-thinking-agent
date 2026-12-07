// Hebrew strings for the Prototype and Test parts of "our work" and the wireframe edit dialog
// (docs/must-list-contract.md, track C2). Same voice as he.ts: plural "you", short, plain verbs.

import type { ChangeDecisionKind, FeedbackKind, WireframeErrorCode } from "@/lib/types";
import { iso } from "./he";

// Section titles live in he.artifacts.sections (the update announcer reads them from there).
export const pt = {
  plan: {
    description: "מה בונים",
    users: "למי",
    task: "המשימה שבודקים",
    testGoal: "מה רוצים ללמוד",
    successSignal: "איך נדע שזה עבד",
    version: (n: number) => `גרסה ${n}`,
  },

  wireframe: {
    versionOf: (n: number, total: number) => `גרסה ${n} מתוך ${total}`,
    byCompanion: "שורטטה על ידי המלווה",
    byTeam: (name: string) => `נערכה על ידי ${iso(name)}`,
    byTeamNoName: "נערכה על ידי הצוות",
    companionShort: "המלווה",
    teamShort: "הצוות",
    note: "מה השתנה",
    versions: (n: number) => (n === 1 ? "גרסה אחת" : `כל ${n} הגרסאות`),
    versionsHide: "הסתרת הגרסאות",
    versionLabel: (n: number) => `גרסה ${n}`,
    showShort: "הצגה",
    showing: "מוצגת עכשיו",
    olderShown: (n: number, latest: number) => `מוצגת גרסה ${n}. הגרסה האחרונה היא ${latest}.`,
    backToLatest: "חזרה לגרסה האחרונה",
    edit: "עריכת טקסטים וסדר",
    editHint: "את המבנה משנים בשיחה עם המלווה. כאן משנים רק טקסטים וסדר.",
    limitReached: "הגעתם ל‑20 גרסאות, המקסימום לסקיצה אחת.",
    dialogTitle: "עריכת הסקיצה",
    closeDialog: "סגירת העריכה",
    closeKeeps: "השינויים שלא נשמרו יחכו כאן עד שתחזרו.",
    saved: (n: number) => `נשמרה גרסה ${n}.`,
    conflict: (n: number, who: string) =>
      `השינויים לא נשמרו: בזמן שערכתם נשמרה גרסה ${n} (${iso(who)}). הסקיצה למטה עדיין מציגה את השינויים שלכם.`,
    errors: {
      unauthorized: "פג תוקף ההתחברות. רעננו את הדף והתחברו שוב. השינויים שלכם עדיין כאן.",
      forbidden: "אין לכם גישה לסקיצה של הצוות הזה.",
      not_found: "הפרויקט לא נמצא. רעננו את הדף.",
      invalid_request: "השמירה לא התקבלה. רעננו את הדף ונסו שוב.",
      workshop_closed: "הסדנה נסגרה, ולכן אי אפשר לשמור עוד שינויים בסקיצה.",
      not_allowed: "אי אפשר לערוך את הסקיצה בשלב הזה.",
      invalid_spec:
        "המלווה שינה את מבנה הסקיצה בינתיים, ולכן אי אפשר לשמור את העריכה הזאת. בטלו את השינויים כדי לטעון את הגרסה החדשה, וערכו אותה.",
      limit: "הגעתם ל‑20 גרסאות, המקסימום לסקיצה אחת. אי אפשר לשמור גרסה נוספת.",
      conflict: "נשמרה בינתיים גרסה חדשה יותר. השינויים שלכם עדיין כאן, נסו לשמור שוב.",
      unknown: "השמירה לא הצליחה. השינויים שלכם עדיין כאן, נסו שוב.",
    } satisfies Record<WireframeErrorCode, string>,
  },

  simulation: {
    label: "סימולציה",
    notEvidence: "המלווה דמיין את התגובה הזאת. זו הנחה, לא משוב אמיתי: בדקו אותה עם הלקוח האמיתי.",
    who: (stakeholder: string) => `איך ${iso(stakeholder)} אולי יגיבו`,
    decision: "על ההחלטה",
    reaction: "התגובה המדומיינת",
    check: "איך בודקים עם הלקוח",
    count: (n: number) => (n === 1 ? "סימולציה אחת" : `${n} סימולציות`),
  },

  questions: {
    to: (stakeholder: string) => `למי: ${iso(stakeholder)}`,
    by: (name: string) => `נכתבה על ידי ${iso(name)}`,
    count: (n: number) => (n === 1 ? "שאלה אחת" : `${n} שאלות`),
  },

  feedback: {
    from: (stakeholder: string) => `מאת ${iso(stakeholder)}`,
    kind: {
      quote: "ציטוט",
      observed_behaviour: "מה ראיתם",
    } satisfies Record<FeedbackKind, string>,
    vague: "כללי מדי",
    vagueHint: "כדאי לחפור עוד: מה בדיוק נאמר, או מה בדיוק ראיתם?",
    number: (n: number) => `משוב ${n}`,
    count: (n: number, vague: number) =>
      `${n === 1 ? "משוב אחד" : `${n} משובים`}${vague > 0 ? `, ${vague === 1 ? "אחד כללי מדי" : `${vague} כלליים מדי`}` : ""}`,
  },

  decisions: {
    kind: {
      accepted: "מקבלים",
      rejected: "לא משנים",
      modified: "משנים בצורה אחרת",
    } satisfies Record<ChangeDecisionKind, string>,
    change: "השינוי",
    reason: "למה",
    after: (n: number) => `בעקבות משוב ${n}`,
    afterMissing: "בעקבות משוב שכבר לא ברשימה",
  },

  finish: "סיום וצפייה בסיכום",
  finishShort: "סיום",

  dev: {
    title: "מעבדת אב־טיפוס ובדיקה",
    scenarios: {
      plan: "רק תוכנית",
      wireframe: "סקיצה אחת",
      many: "20 גרסאות, סקיצה בקצה",
      simulations: "סימולציות",
      test: "שלב הבדיקה",
      everything: "הכול",
      empty: "ריק",
    },
    saveResult: "תוצאת השמירה",
    saveResults: {
      ok: "מצליחה",
      conflict: "התנגשות",
      invalid_spec: "מבנה השתנה",
      limit: "20 גרסאות",
      workshop_closed: "סדנה סגורה",
      unknown: "תקלת רשת",
    },
  },
} as const;
