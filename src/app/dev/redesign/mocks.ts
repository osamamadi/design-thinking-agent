// Dev-only fake data for /dev/redesign (see docs/redesign-contract.md). Fake content, not UI copy.
import type { AdminTeamRow, RoomSummary } from "@/lib/types";

export { MEMBERS, ME, MESSAGES } from "@/app/dev/flow/mocks";
export { mockArtifacts } from "@/app/dev/artifacts/mocks";

/** Fixed "now" for relative times (Date.now() during render breaks prerendering). */
export const MOCK_NOW = Date.UTC(2026, 10, 25, 9, 0);
const ago = (min: number) => MOCK_NOW - min * 60_000;

export const WORKSHOP_NAME = 'אוקולוגיה חשיבה עיצובית תשפ"ז א';
export const JOIN_CODE = "911670";
export const LONG_ROOM = "הצוות של מחלקת הנדסת תעשייה וניהול, קבוצה ב׳";
export const WORKSHOP_CREATED = Date.UTC(2026, 10, 23, 8, 0);

export const ROOMS: RoomSummary[] = [
  { id: "r1", name: "הנווטים", firstNames: ["דנה", "Yoav", "נור"], memberCount: 3, open: true },
  {
    id: "r2",
    name: "Design Squad",
    firstNames: ["Lior", "רואן", "עדי", "תום"],
    memberCount: 4,
    open: true,
  },
  { id: "r3", name: LONG_ROOM, firstNames: ["מיקה"], memberCount: 1, open: false },
  { id: "r4", name: "Bee", firstNames: ["שירה"], memberCount: 1, open: false },
  { id: "r5", name: "נורות", firstNames: ["אמיר", "Maya"], memberCount: 2, open: true },
];

const row = (
  teamId: string,
  name: string,
  memberNames: string[],
  stage: AdminTeamRow["stage"],
  messageCount: number,
  shortcutRequests: number,
  minutesAgo: number,
  passwordSet = true,
): AdminTeamRow => ({
  teamId,
  projectId: `p-${teamId}`,
  name,
  passwordSet,
  memberNames,
  members: memberNames.map((n, i) => ({ uid: `${teamId}-u${i}`, name: n })),
  stage,
  messageCount,
  shortcutRequests,
  lastActivityAt: ago(minutesAgo),
  hasPersona: stage !== "empathy",
  basedOnRealData: stage !== "empathy",
});

/** Five teams in five stages: one long Hebrew name, one LTR name, one without a password. */
export const ADMIN_TEAMS: AdminTeamRow[] = [
  row("t1", "הנווטים", ["דנה לוי", "Yoav Ben-David", "נור חלבי"], "define", 42, 1, 3),
  row(
    "t2",
    "Design Squad",
    ["Lior Katz", "רואן מסארווה", "עדי שרון", "תום"],
    "ideate-divergent",
    67,
    0,
    18,
  ),
  row("t3", LONG_ROOM, ["מיקה אברהמי־רוזנטל"], "empathy", 9, 3, 50, false),
  row("t4", "נורות", ["אמיר ח׳ורי", "Maya G."], "prototype", 120, 2, 60 * 5),
  row("t5", "Bee", ["שירה", "גל", "עומר"], "test", 154, 0, 60 * 26),
];
