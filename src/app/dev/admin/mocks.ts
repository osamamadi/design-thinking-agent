// Dev-only fake data for /dev/admin. Names and texts are fake content, not UI copy.
import type {
  AdminTeamDetail,
  AdminTeamRow,
  AdminWorkshopDetail,
  AdminWorkshopSummary,
  Message,
  ProjectEvent,
} from "@/lib/types";
import { mockBrief } from "../brief/mocks";

// Fixed times: Date.now() during render breaks prerendering (cacheComponents).
const T0 = Date.UTC(2026, 10, 25, 7, 0);
const min = (n: number) => T0 + n * 60_000;
const day = (n: number) => T0 - n * 86_400_000;

const LONG_WORKSHOP =
  "Design Thinking למהנדסות ומהנדסי תעשייה וניהול, סמסטר א׳ תשפ״ז, קבוצת יום שלישי";
const LONG_TEAM = "הצוות של מחלקת הנדסת תעשייה וניהול, קבוצה ב׳ (Design Squad)";

export function workshops(long: boolean): AdminWorkshopSummary[] {
  return [
    {
      id: "w1",
      name: long ? LONG_WORKSHOP : "סדנת חדשנות, סמסטר א׳",
      joinCode: "482913",
      status: "open",
      createdAt: day(2),
      teamCount: 6,
    },
    {
      id: "w2",
      name: "Design Thinking Bootcamp",
      joinCode: "071562",
      status: "open",
      createdAt: day(9),
      teamCount: 1,
    },
    {
      id: "w3",
      name: "פיילוט קיץ 2026",
      joinCode: "930417",
      status: "closed",
      createdAt: day(140),
      teamCount: 0,
    },
  ];
}

const row = (
  teamId: string,
  name: string,
  memberNames: string[],
  stage: AdminTeamRow["stage"],
  messageCount: number,
  shortcutRequests: number,
  minutesAgo: number,
  hasPersona: boolean,
): AdminTeamRow => ({
  teamId,
  projectId: `p-${teamId}`,
  name,
  // t4 stands for a migrated room that has no password yet.
  passwordSet: teamId !== "t4",
  memberNames,
  members: memberNames.map((n, i) => ({ uid: `${teamId}-u${i}`, name: n })),
  stage,
  messageCount,
  shortcutRequests,
  lastActivityAt: min(-minutesAgo),
  hasPersona,
  basedOnRealData: hasPersona,
});

export function workshopDetail(long: boolean, empty: boolean): AdminWorkshopDetail {
  const [w] = workshops(long);
  const teams = [
    row(
      "t1",
      long ? LONG_TEAM : "הנווטים",
      long
        ? ["דנה לוי", "Yoav Ben-David", "נור חלבי", "מיקה אברהמי־רוזנטל"]
        : ["דנה לוי", "Yoav Ben-David", "נור חלבי"],
      "define",
      42,
      1,
      3,
      true,
    ),
    row("t2", "Team Phoenix", ["Lior Katz", "רואן מסארווה"], "ideate-divergent", 67, 0, 18, true),
    row(
      "t3",
      "מחפשי הקפה",
      ["עדי שרון", "אמיר ח׳ורי", "Maya G.", "תום"],
      "empathy",
      9,
      3,
      95,
      false,
    ),
    row("t4", "בלי שם עדיין", ["שחר"], "empathy", 0, 0, 60 * 26, false),
    row("t5", "אב טיפוס בע״מ", ["גל", "עומר", "ליה"], "prototype", 120, 2, 60 * 30, true),
    row("t6", "Test Pilots", ["Sami", "רוני"], "test", 154, 0, 60 * 24 * 5, true),
  ];
  return { workshop: { ...w, teamCount: empty ? 0 : teams.length }, teams: empty ? [] : teams };
}

const MEMBERS = [
  { uid: "u-dana", name: "דנה לוי", photoURL: null },
  { uid: "u-yoav", name: "Yoav Ben-David", photoURL: null },
  { uid: "u-noor", name: "נור חלבי", photoURL: null },
];
const LONG_MEMBER = {
  uid: "u-mika",
  name: "מיקה אברהמי־רוזנטל מהמחלקה להנדסת תעשייה",
  photoURL: null,
};

const s = (id: string, uid: string, text: string, at: number): Message => ({
  id,
  role: "student",
  text,
  createdAt: min(at),
  status: "complete",
  authorUid: uid,
  authorName: [...MEMBERS, LONG_MEMBER].find((m) => m.uid === uid)?.name,
});
const c = (id: string, text: string, at: number): Message => ({
  id,
  role: "companion",
  text,
  createdAt: min(at),
  status: "complete",
});

const MESSAGES: Message[] = [
  { ...s("m0", "u-dana", "אנחנו מתחילים: האתגר הוא הגעה של סטודנטים חדשים לקמפוס.", -1500) },
  c("m0c", "בשביל מי בדיוק? נסו לתאר אדם אחד שפגשתם, לא קבוצה.", -1499),
  s("m1", "u-yoav", "ראיינו שלוש סטודנטיות שנה ראשונה על ההגעה לקמפוס.", 1),
  c("m2", "מה הפתיע אתכם הכי הרבה במה ששמעתם? נסו לצטט משפט אחד מהראיונות.", 2),
  s("m3", "u-dana", 'אחת אמרה: "אני לא רוצה עוד אפליקציה, אני רוצה שמישהו יענה לי".', 4),
  s("m4", "u-dana", "וזה חזר אצל כולן בצורה כזאת או אחרת.", 5),
  s("m5", "u-noor", "Onboarding של האוניברסיטה נראה להן כמו טופס ארוך, לא כמו עזרה.", 7),
  c(
    "m6",
    "**שימו לב לפער** בין מה שהמערכת מציעה לבין מה שהן מחפשות. איך הייתם מנסחים את הצורך שלהן במשפט אחד?",
    8,
  ),
  s("m7", "u-yoav", "אולי פשוט תכתוב לנו את הפרסונה? יש לנו הגשה מחר.", 10),
  c(
    "m8",
    "אני מבין את הלחץ. אבל הפרסונה שלכם צריכה לבוא מהראיונות שלכם. מה הדבר הראשון שהייתם כותבים עליה?",
    11,
  ),
];

const EVENTS: ProjectEvent[] = [
  {
    id: "e0",
    type: "session_start",
    at: min(-1500),
    authorUid: "u-dana",
    data: { stage: "empathy" },
  },
  {
    id: "e1",
    type: "message_sent",
    at: min(1),
    authorUid: "u-yoav",
    data: { stage: "empathy", length: 52, pasted: false, pastedLength: 0 },
  },
  {
    id: "e2",
    type: "message_sent",
    at: min(7),
    authorUid: "u-noor",
    data: { stage: "empathy", length: 64, pasted: true, pastedLength: 64 },
  },
  {
    id: "e3",
    type: "artifact_saved",
    at: min(8),
    authorUid: "u-noor",
    data: { type: "persona", version: 2 },
  },
  {
    id: "e4",
    type: "shortcut_request",
    at: min(10),
    authorUid: "u-yoav",
    data: { kind: "persona", stage: "empathy" },
  },
  { id: "e5", type: "transition_suggested", at: min(14), authorUid: null, data: { to: "define" } },
  {
    id: "e6",
    type: "transition_declined",
    at: min(15),
    authorUid: "u-dana",
    data: { to: "define" },
  },
  {
    id: "e7",
    type: "stage_transition",
    at: min(22),
    authorUid: "u-dana",
    data: { from: "empathy", to: "define", initiatedBy: "agent", messagesInStage: 18 },
  },
  {
    id: "e8",
    type: "message_sent",
    at: min(23),
    authorUid: "u-gone",
    data: { stage: "define", length: 12, pasted: false, pastedLength: 0 },
  },
];

export function teamDetail(long: boolean, empty: boolean): AdminTeamDetail {
  const members = long ? [...MEMBERS, LONG_MEMBER] : MEMBERS;
  return {
    team: {
      id: "t1",
      workshopId: "w1",
      name: long ? LONG_TEAM : "הנווטים",
      passwordSet: !long, // long names also show the "not set" status
      members,
    },
    project: {
      id: "p-t1",
      stage: empty ? "empathy" : "define",
      stageHistory: empty
        ? []
        : [
            {
              from: "empathy",
              to: "define",
              at: min(22),
              initiatedBy: "agent",
              messagesInStage: 18,
            },
            {
              from: "define",
              to: "empathy",
              at: min(40),
              initiatedBy: "student",
              messagesInStage: 4,
            },
            {
              from: "empathy",
              to: "define",
              at: min(55),
              initiatedBy: "agent",
              messagesInStage: 6,
            },
          ],
      completedStages: empty ? [] : ["empathy"],
      artifacts: empty
        ? {}
        : {
            persona: {
              content: long
                ? 'מאיה, 19, סטודנטית שנה ראשונה להנדסה. גרה בקריית שמונה, נוסעת שעתיים לכל כיוון, ועובדת בערבים במשמרות במסעדה.\n\nמה שהיא אמרה בראיון: "אני לא רוצה עוד אפליקציה, אני רוצה שמישהו יענה לי". היא מרגישה לבד מול המערכת, ושואלת קודם בקבוצת ה‑WhatsApp של השנתון.\n\nמה חשוב לה: תשובה מהירה מאדם אמיתי ברגע של לחץ, בלי טפסים.'
                : "מאיה, 19, סטודנטית שנה ראשונה. גרה רחוק מהקמפוס ומרגישה לבד מול המערכת.",
              updatedAt: min(8),
              version: 2,
            },
          },
      shortcutRequests: empty ? 0 : 1,
      messageCount: empty ? 0 : MESSAGES.length,
    },
    messages: empty ? [] : MESSAGES,
    events: empty ? [] : EVENTS,
    brief: empty ? null : mockBrief(3),
  };
}
