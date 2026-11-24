// Seed data for the UI track. Shapes match src/lib/types.ts exactly.
import type { Conversation, Message, UserProfile } from "@/lib/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// Fixed reference so server and client render the same seed.
const NOW = Date.UTC(2026, 10, 24, 9, 30);

export function seedUser(): UserProfile {
  return {
    uid: "mock-uid",
    displayName: "נועה בן-דוד",
    email: "noa@example.com",
    photoURL: null,
    onboardingCompleted: true,
    createdAt: NOW - 10 * DAY,
    stats: { studentMessages: 0 },
    badges: {},
  };
}

export function seedConversations(): Conversation[] {
  return [
    {
      id: "c-clinic",
      title: "תורים במרפאה לקשישים שגרים לבד",
      createdAt: NOW - 2 * DAY,
      updatedAt: NOW - 3 * HOUR,
      messageCount: 6,
      stage: "define",
      completedStages: ["empathy"],
      xp: 46,
    },
    {
      id: "c-campus",
      title: "Onboarding לסטודנטים חדשים בקמפוס",
      createdAt: NOW - 5 * DAY,
      updatedAt: NOW - 1 * DAY - 2 * HOUR,
      messageCount: 4,
      stage: "empathy",
      completedStages: [],
      xp: 16,
    },
    {
      id: "c-long",
      title: "איך עוזרים להורים עובדים לתאם הסעות בין חוגים בלי עשר קבוצות וואטסאפ",
      createdAt: NOW - 9 * DAY,
      updatedAt: NOW - 8 * DAY,
      messageCount: 2,
      stage: "ideate-divergent",
      completedStages: ["empathy", "define"],
      xp: 63,
    },
  ];
}

export function seedMessages(): Record<string, Message[]> {
  const t = NOW - 3 * HOUR - 20 * 60_000;
  return {
    "c-clinic": [
      m(
        "m1",
        "student",
        "אנחנו עובדים עם מרפאה שכונתית. הרבה מטופלים מבוגרים מפספסים תורים ואנחנו לא בטוחים למה.",
        t,
      ),
      m(
        "m2",
        "companion",
        "נקודת פתיחה טובה. **ממי** שמעתם שהם מפספסים תורים: מהצוות במרפאה או מהמטופלים עצמם?",
        t + 60_000,
      ),
      m(
        "m3",
        "student",
        "מהמזכירה. היא אמרה שבעיקר אנשים שגרים לבד ושאין להם סמארטפון.",
        t + 4 * 60_000,
      ),
      m(
        "m4",
        "companion",
        "זה כבר דפוס. לפני שקופצים לפתרון, כמה שאלות:\n\n1. דיברתם עם **מטופל אחד** כזה?\n2. איך הוא מקבל היום תזכורת לתור?\n3. מי עוד מעורב: בן משפחה, שכן, עובדת סוציאלית?\n\nאיזו מהן אתם יכולים לבדוק השבוע?",
        t + 5 * 60_000,
      ),
      m("m5", "student", "את השנייה. נתקשר לשלושה מטופלים ונשאל אותם.", t + 9 * 60_000),
      m(
        "m6",
        "companion",
        "מעולה. כשתשאלו, נסו לבקש **סיפור** על הפעם האחרונה שפספסו תור, לא דעה כללית.",
        t + 10 * 60_000,
        "stopped",
      ),
    ],
    "c-campus": [
      m("m1", "student", "רוצים לשפר את השבוע הראשון של סטודנטים חדשים.", NOW - DAY - 3 * HOUR),
      m(
        "m2",
        "companion",
        "על איזה סטודנט אתם חושבים? תארו אחד, עם שם, ומה מלחיץ אותו ביום הראשון.",
        NOW - DAY - 3 * HOUR + 60_000,
      ),
    ],
    "c-long": [],
  };
}

function m(
  id: string,
  role: Message["role"],
  text: string,
  createdAt: number,
  status: Message["status"] = "complete",
): Message {
  return { id, role, text, createdAt, status };
}

/** Streamed reply: Hebrew with English terms, a list, bold and a code block. */
export const MOCK_REPLY = [
  "שאלה טובה לפתוח בה. לפני שנמשיך, בואו נעצור רגע על ה-**persona** שלכם:",
  "",
  "1. מי בדיוק המשתמש? תארו **אדם אחד**, לא קבוצה.",
  "2. מה הוא עושה ביום רגיל, ואיפה הבעיה פוגשת אותו?",
  "3. מה שמעתם ממנו במילים שלו, ב-interview?",
  "",
  "אם נוח לכם לרשום את זה כמבנה, אפשר כך:",
  "",
  "```yaml",
  "persona:",
  "  name: ...",
  "  context: ...",
  '  quote: "..."',
  "```",
  "",
  "על איזו מהשלוש אתם **הכי פחות** בטוחים?",
].join("\n");
