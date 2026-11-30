// Dev-only mock data for /dev/flow. Not UI copy (names and messages are fake content).
import type { ChatMessage, Project, RoomSummary, Team, TeamMember } from "@/lib/types";

// Fixed times: Date.now() during render breaks prerendering (cacheComponents).
const T0 = Date.UTC(2026, 10, 25, 8, 0);
const min = (n: number) => T0 + n * 60_000;

export const ME = "u-dana";

export const MEMBERS: TeamMember[] = [
  { uid: ME, name: "דנה לוי", photoURL: null },
  { uid: "u-yoav", name: "Yoav Ben-David", photoURL: null },
  { uid: "u-noor", name: "נור חלבי", photoURL: null },
  { uid: "u-mika", name: "מיקה אברהמי־רוזנטל", photoURL: null },
];

/** `passwordSet: false` = a migrated room (the "set a room password" banner). */
export function mockTeam(members = MEMBERS, longName = false, passwordSet = true): Team {
  return {
    id: "t1",
    workshopId: "w1",
    name: longName ? "הצוות של מחלקת הנדסת תעשייה וניהול, קבוצה ב׳ (Design Squad)" : "הנווטים",
    passwordSet,
    memberIds: members.map((m) => m.uid),
    members,
    projectId: "p1",
    dailyReplies: { day: "2026-11-25", count: 12 },
    createdBy: ME,
    createdAt: T0,
  };
}

export function mockProject(answeringUid: string | null): Project {
  return {
    id: "p1",
    teamId: "t1",
    workshopId: "w1",
    memberIds: MEMBERS.map((m) => m.uid),
    title: "הנווטים",
    createdAt: T0,
    updatedAt: min(40),
    messageCount: 7,
    stage: "define",
    stageEnteredAt: min(30),
    stageHistory: [],
    completedStages: ["empathy"],
    questionsAnsweredInStage: 2,
    messagesInStage: 3,
    artifacts: {
      persona: {
        content: "מאיה, 19, סטודנטית שנה ראשונה. גרה רחוק מהקמפוס ומרגישה לבד מול המערכת.",
        updatedAt: min(25),
        version: 2,
      },
    },
    evidence: { source: "interviews", recordedAt: min(10) },
    pendingTransition: null,
    shortcutRequests: 0,
    xp: 38,
    replyInProgress: answeringUid
      ? { messageId: "m-x", authorUid: answeringUid, startedAt: min(41) }
      : null,
    memberActivity: {},
    brief: null,
    briefOriginAskedAt: null,
  };
}

const student = (id: string, uid: string, text: string, at: number): ChatMessage => ({
  id,
  role: "student",
  text,
  createdAt: min(at),
  status: "complete",
  authorUid: uid,
  authorName: MEMBERS.find((m) => m.uid === uid)?.name,
});
const companion = (id: string, text: string, at: number): ChatMessage => ({
  id,
  role: "companion",
  text,
  createdAt: min(at),
  status: "complete",
});

export const MESSAGES: ChatMessage[] = [
  student("m1", "u-yoav", "ראיינו שלוש סטודנטיות שנה ראשונה על ההגעה לקמפוס.", 1),
  companion("m2", "מה הפתיע אתכם הכי הרבה במה ששמעתם? נסו לצטט משפט אחד מהראיונות.", 2),
  student("m3", ME, 'אחת אמרה: "אני לא רוצה עוד אפליקציה, אני רוצה שמישהו יענה לי".', 4),
  student("m4", ME, "וזה חזר אצל כולן בצורה כזאת או אחרת.", 5),
  student(
    "m5",
    "u-noor",
    "Onboarding של האוניברסיטה נראה להן כמו טופס ארוך, לא כמו עזרה. גם WhatsApp של הקבוצה עונה מהר יותר מהמזכירות.",
    7,
  ),
  companion(
    "m6",
    "**שימו לב לפער** בין מה שהמערכת מציעה לבין מה שהן מחפשות. איך הייתם מנסחים את הצורך שלהן במשפט אחד?",
    8,
  ),
  student("m7", "u-mika", "הן צריכות אדם אמיתי שזמין ברגע של לחץ, לא עוד ערוץ מידע.", 10),
];

const LONG_ROOM = "הצוות של מחלקת הנדסת תעשייה וניהול, קבוצה ב׳ (Design Squad)";

/** The room list on /team: free, full, not open yet (no password), empty, long names. */
export function mockRooms(longNames = false): RoomSummary[] {
  return [
    {
      id: "r1",
      name: longNames ? LONG_ROOM : "הנווטים",
      firstNames: ["דנה", "Yoav"],
      memberCount: 2,
      open: true,
    },
    {
      id: "r2",
      name: "Team Phoenix",
      firstNames: longNames
        ? ["מיקה", "אלכסנדרה", "Bartholomew", "עבד אל־רחמן"]
        : ["Lior", "רואן", "עדי", "תום"],
      memberCount: 4,
      open: true,
    },
    {
      id: "r3",
      name: "מחפשי הקפה",
      firstNames: ["נור", "אמיר", "Maya"],
      memberCount: 3,
      open: true,
    },
    {
      id: "r5",
      name: longNames ? "החדר הוותיק מהסמסטר הקודם, לפני שהיו סיסמאות (Legacy Room)" : "Bee",
      firstNames: ["שירה"],
      memberCount: 1,
      open: false,
    },
    { id: "r4", name: "בלי שם עדיין", firstNames: [], memberCount: 0, open: true },
  ];
}
