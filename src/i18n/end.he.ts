// Hebrew strings for the end screen (/end) and the questionnaire card (docs/must-list-contract.md,
// track C1). The questionnaire ITEMS and ANSWER WORDS are never here: they come from the
// definition exactly as the paper words them.

import type { QuestionnaireErrorCode } from "@/lib/types";
import { iso } from "./he";

export const end = {
  title: (team: string) => `הסיכום של ${iso(team)}`,
  titleNoName: "הסיכום של הצוות",
  closedNote: "הסדנה נסגרה, והמלווה כבר לא עונה. כל מה ששמרתם נשאר כאן.",
  openNote: "הסדנה עדיין פתוחה. אפשר לחזור לשיחה ולהמשיך מאיפה שעצרתם.",
  backToChat: "חזרה לשיחה",
  pathTitle: "הדרך שעשיתם",
  pathStep: (n: number, total: number, label: string, back: boolean) =>
    `${n} מתוך ${total}: ${label}${back ? ", חזרה לשלב קודם" : ""}`,
  summaryTitle: "מה ששמרתם, במילים שלכם",
  loadError: "לא הצלחנו לטעון את הסיכום.",

  q: {
    title: "שאלון קצר לסיום",
    facts: [
      "השאלון לא חובה.",
      "הוא לוקח כמה דקות.",
      "נשתמש רק בתשובות של מי שהסכימו להשתתף במחקר.",
    ],
    sample: "שאלון לדוגמה: הפריטים עוד לא הוחלפו בשאלון מהמאמר. בגרסה האמיתית הוא לא יוצג כך.",
    itemsLabel: "פריטי השאלון",
    clear: "ניקוי התשובה",
    clearFor: (n: number) => `ניקוי התשובה לפריט ${n}`,
    progress: (answered: number, total: number) => `עניתם על ${answered} מתוך ${total}`,
    partialOk: "אפשר לשלוח גם בלי לענות על הכול.",
    needOne: "כדי לשלוח, בחרו תשובה לפחות לפריט אחד.",
    submit: "שליחת התשובות",
    submitting: "שולחים…",
    skip: "דילוג על השאלון",
    skippedTitle: "דילגתם על השאלון",
    skippedBody: "אם תרצו, אפשר לענות עליו עכשיו או מאוחר יותר.",
    answerNow: "מענה על השאלון",
    savedTitle: "התשובות נשמרו. תודה.",
    savedCount: (answered: number, total: number) =>
      answered === 1
        ? `נשמרה תשובה אחת מתוך ${total}.`
        : `נשמרו ${answered} תשובות מתוך ${total}.`,
    change: "שינוי התשובות",
    cancelChange: "ביטול השינויים",
    loadError: "לא הצלחנו לטעון את השאלון.",
    errors: {
      unauthorized: "פג תוקף ההתחברות. רעננו את הדף והתחברו שוב. התשובות שלכם עדיין מסומנות.",
      forbidden: "השאלון מיועד לסטודנטים בסדנה.",
      invalid_request: "התשובות לא התקבלו. רעננו את הדף ונסו שוב.",
      not_available: "השאלון לא זמין כרגע.",
      no_team: "השאלון מיועד לחברי צוות. היכנסו לחדר של הצוות.",
      unknown: "השליחה לא הצליחה. התשובות שלכם עדיין מסומנות, נסו שוב.",
    } satisfies Record<QuestionnaireErrorCode, string>,
  },

  dev: {
    title: "מעבדת מסך הסיום",
    data: "נתונים",
    datas: { full: "הכול נשמר", partial: "עד הרעיון", empty: "לא נשמר כלום" },
    workshop: "הסדנה",
    workshops: { closed: "סגורה", open: "פתוחה" },
    screen: "מסך",
    screens: { ready: "מוכן", loading: "טוען", error: "שגיאה" },
    questionnaire: "שאלון",
    questionnaires: {
      fresh: "עוד לא נענה",
      saved: "נשלח",
      loading: "טוען",
      error: "שגיאה",
      hidden: "לא זמין",
    },
    submitFails: "שליחה נכשלת",
    longItems: "פריטים ארוכים באנגלית",
  },
} as const;
