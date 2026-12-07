// Made-up brief data for /dev/brief and the admin lab. Fixed times (no Date.now in render).
import type { Brief, BriefContent } from "@/lib/types";
import { ME, MEMBERS } from "../flow/mocks";

export const SAVED_AT = Date.UTC(2026, 10, 30, 8, 40);
export const TEAMMATE = MEMBERS[2];

export const FILLED: BriefContent = {
  customer:
    "הספרייה העירונית בחיפה. מנהלת הספרייה מבקשת שנחשוב איך בני נוער בגילאי 14 עד 17 יחזרו לבוא לספרייה אחרי הלימודים.",
  stakeholders:
    "ספרניות במחלקת הנוער, הורים, מורים לספרות בתיכון השכונתי, רכז הנוער של העירייה, ובני הנוער עצמם.",
  problems:
    "״אין איפה לשבת עם חברים בלי שמשתיקים אותנו״.\nשעות הפתיחה נגמרות בשש, בדיוק כשהחוגים נגמרים.\nהאתר לא עובד טוב בטלפון.",
  findings:
    "תלמידה בכיתה י׳: ״אני באה רק כשיש מבחן, כי שקט פה. אחרת אין סיבה״.\nספרנית: ״בימי שלישי יש פה שלושים ילדים, בשאר הימים כמעט אף אחד״.\nבתצפית של שעתיים ראינו 4 בני נוער, כולם עם אוזניות, אף אחד לא השאיל ספר.\nרוב מי שדיברנו איתם מגלים אירועים דרך Instagram ולא דרך האתר.",
  unknowns:
    "למה דווקא ימי שלישי מלאים? האם ההורים רואים בספרייה מקום בטוח? מה קורה בספריות בערים אחרות?",
  notes: "הספרייה מוכנה לנסות שינוי קטן בחודש הבא, בלי תקציב לשיפוץ.",
  source: "interviews",
};

export function mockBrief(
  versionNumber: number,
  patch: Partial<Brief> = {},
  content: BriefContent = FILLED,
): Brief {
  return {
    ...content,
    versionId: `v${versionNumber}-mock`,
    versionNumber,
    savedAt: SAVED_AT - (5 - versionNumber) * 3_600_000,
    savedByUid: ME,
    savedByName: MEMBERS[0].name,
    ...patch,
  };
}

/** Over 4,000 characters in total once added to FILLED. */
export const OVER_LIMIT_FINDINGS = `${FILLED.findings}\n${"בראיון נוסף שמענו שוב שהספרייה מרגישה כמו מקום למבחנים ולא מקום לבלות בו. ".repeat(48)}`;

/** A long, mixed Hebrew + English customer line (bidi check). */
export const LONG_CUSTOMER =
  "Haifa Public Library, מחלקת הנוער: מבקשים שנבין למה בני נוער מפסיקים להגיע אחרי כיתה ט׳, ושנציע ניסוי קטן שאפשר להריץ במשך חודש אחד בלי תקציב נוסף ובלי לשנות את שעות העבודה של הצוות הקבוע.";

/** A very long display name with no spaces in its second half (overflow check at 375px). */
export const LONG_NAME =
  "עלמה־אביגיל בן־שושן־רוזנבלום Maximiliana‑Konstantinopoulou‑Vanderbilt";

/** The teammate's newer version in the conflict / teammate demos. */
export function teammateVersion(base: Brief, longName = false): Brief {
  return mockBrief(
    base.versionNumber + 1,
    {
      savedByUid: TEAMMATE.uid,
      savedByName: longName ? LONG_NAME : TEAMMATE.name,
      savedAt: SAVED_AT + 600_000,
    },
    {
      ...contentOfMock(base),
      problems: `${base.problems}\nאין מקום לטעון טלפון.`,
      findings:
        "ספרנית: ״בימי שלישי יש פה שלושים ילדים, בשאר הימים כמעט אף אחד״.\nבתצפית של שעתיים ראינו 4 בני נוער.",
      source: "observations",
    },
  );
}

function contentOfMock(b: Brief): BriefContent {
  const { customer, stakeholders, problems, findings, unknowns, notes, source } = b;
  return { customer, stakeholders, problems, findings, unknowns, notes, source };
}

/** The user's own edits in the conflict / teammate demos. */
export const MY_EDITS: Partial<BriefContent> = {
  findings: `${FILLED.findings}\nמורה לספרות: ״אם תהיה שם פינה לעבודה בקבוצות, אביא את הכיתה״.`,
  notes: `${FILLED.notes} כדאי לשאול על ימי שלישי בפגישה הבאה.`,
  source: "data",
};

/** Text with contact details, and what the server would save. */
export const WITH_CONTACTS: Partial<BriefContent> = {
  notes: "לתיאום עם הספרייה: library.youth@example.org או 04-8123456. רכז הנוער: 052-123-4567.",
};
export const CLEANED_NOTES =
  "לתיאום עם הספרייה: [פרט קשר הוסר] או [פרט קשר הוסר]. רכז הנוער: [פרט קשר הוסר].";
