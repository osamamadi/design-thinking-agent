// Research exports of one workshop (pure; docs/phase-3-contract.md "Export").
// - Pseudonyms are assigned over ALL students of the workshop (every team member), so a consent
//   change never renumbers anyone: participants by (user createdAt, uid) -> P001.., teams by
//   (createdAt, id) -> T01.. (the number grows past 999 / 99 if needed).
// - Only participants with researchConsent.agreed === true appear in any file.
// - No names, emails, uids or team names in the files. Free text (messages) is exported as
//   written: names a student typed inside a message are NOT scrubbed.
import { companionMessageId } from "@/lib/ids";
import type {
  EventValue,
  Message,
  ProjectEvent,
  QuestionnaireAnswer,
  ResearchConsent,
  Team,
} from "@/lib/types";
import { toCsv } from "./csv";

export interface ExportUser {
  uid: string;
  /** Account creation (users/{uid}.createdAt); 0 when the user doc is missing. */
  createdAt: number;
  researchConsent: ResearchConsent | null;
  displayName: string;
  email: string;
}

export interface ExportTeam {
  team: Pick<Team, "id" | "name" | "createdAt" | "memberIds" | "members">;
  messages: Message[];
  events: ProjectEvent[];
}

/** One student's questionnaire answers (questionnaires/{workshopId}_{uid}). */
export interface ExportQuestionnaire {
  uid: string;
  /** The team at submission time. */
  teamId: string;
  answers: Record<string, QuestionnaireAnswer>;
  submittedAt: number;
}

export interface WorkshopExportInput {
  /** Users referenced by the teams' memberIds (missing ones are treated as "never answered"). */
  users: ExportUser[];
  teams: ExportTeam[];
  /** Loaded only for the questionnaire file. */
  questionnaires?: ExportQuestionnaire[];
}

export interface Pseudonyms {
  participant: Map<string, string>;
  team: Map<string, string>;
  /** uids with researchConsent.agreed === true. */
  agreed: Set<string>;
}

const code = (prefix: string, n: number, digits: number) =>
  `${prefix}${String(n).padStart(digits, "0")}`;

export function assignPseudonyms(input: WorkshopExportInput): Pseudonyms {
  const users = new Map(input.users.map((u) => [u.uid, u]));
  const uids = new Set(input.teams.flatMap((t) => t.team.memberIds));
  const participants = [...uids].sort(
    (a, b) => (users.get(a)?.createdAt ?? 0) - (users.get(b)?.createdAt ?? 0) || cmp(a, b),
  );
  const teams = byTeamCreated(input.teams);
  return {
    participant: new Map(participants.map((uid, i) => [uid, code("P", i + 1, 3)])),
    team: new Map(teams.map((t, i) => [t.team.id, code("T", i + 1, 2)])),
    agreed: new Set(participants.filter((uid) => users.get(uid)?.researchConsent?.agreed === true)),
  };
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const iso = (ms: number) => new Date(ms).toISOString();

/** Teams in pseudonym order (T01, T02...). */
function byTeamCreated(teams: ExportTeam[]): ExportTeam[] {
  return [...teams].sort(
    (a, b) => a.team.createdAt - b.team.createdAt || cmp(a.team.id, b.team.id),
  );
}

/** Student messages of agreed authors and the companion replies to exactly those messages. */
export function consentedMessages(messages: Message[], agreed: Set<string>): Message[] {
  const students = messages.filter(
    (m) => m.role === "student" && m.authorUid !== undefined && agreed.has(m.authorUid),
  );
  const studentIds = new Set(students.map((m) => m.id));
  const replyIds = new Set(students.map((m) => companionMessageId(m.id)));
  return messages
    .filter((m) => (m.role === "student" ? studentIds.has(m.id) : replyIds.has(m.id)))
    .sort((a, b) => a.createdAt - b.createdAt || cmp(a.id, b.id));
}

/** Events of agreed authors, plus team-level events (authorUid null) of teams with an agreed member. */
export function consentedEvents(exportTeam: ExportTeam, agreed: Set<string>): ProjectEvent[] {
  const teamAgreed = exportTeam.team.memberIds.some((uid) => agreed.has(uid));
  return exportTeam.events
    // `model_usage` (token counts per model call) is operational, not research data: never exported.
    .filter((e) => e.type !== "model_usage")
    .filter((e) => (e.authorUid === null ? teamAgreed : agreed.has(e.authorUid)))
    .sort((a, b) => a.at - b.at || cmp(a.id, b.id));
}

/** The `data` keys of docs/phase-3-contract.md "Research events"; anything else is dropped. */
export const EXPORTED_EVENT_KEYS = [
  "stage",
  "length",
  "pasted",
  "pastedLength",
  "from",
  "to",
  "initiatedBy",
  "messagesInStage",
  "kind",
  "type",
  "version",
  // Phase 5 (brief_saved, brief_origin_asked, briefVersionId on messages / transitions).
  // Counts and ids only: the brief text and the saver's name are never in an event.
  "briefVersionId",
  "versionNumber",
  "source",
  "qualifies",
  "filledFields",
  "chars",
  "removedEmails",
  "removedPhones",
  // MUST list (docs/must-list-contract.md): wireframe_version (author is "companion" | "team",
  // never a uid; components, number) and questionnaire_submitted (answered). Counts and kinds only.
  "author",
  "components",
  "answered",
  "number",
] as const;

/** Every identifier of the workshop that must never appear in a file. */
export function identifiersOf(input: WorkshopExportInput): { uids: string[]; words: Set<string> } {
  const uids = new Set<string>();
  const words = new Set<string>();
  const add = (value: string) => {
    const v = value.trim().toLowerCase();
    if (v) words.add(v);
  };
  for (const u of input.users) {
    uids.add(u.uid);
    add(u.displayName);
    add(u.email);
    add(u.email.split("@")[0] ?? "");
  }
  for (const { team } of input.teams) {
    team.memberIds.forEach((uid) => uids.add(uid));
    team.members.forEach((m) => add(m.name));
    add(team.name);
  }
  return { uids: [...uids].filter(Boolean), words };
}

/** Allowed keys only; a string value that is (or contains a uid / email of) a person is dropped. */
export function sanitizeEventData(
  data: Record<string, EventValue>,
  ids: ReturnType<typeof identifiersOf>,
): Record<string, EventValue> {
  const out: Record<string, EventValue> = {};
  for (const key of EXPORTED_EVENT_KEYS) {
    const value = data[key];
    if (value === undefined) continue;
    if (typeof value === "string") {
      const lower = value.trim().toLowerCase();
      if (ids.words.has(lower) || ids.uids.some((uid) => value.includes(uid))) continue;
      if ([...ids.words].some((w) => w.includes("@") && lower.includes(w))) continue;
    }
    out[key] = value;
  }
  // brief_saved: pasted characters never exceed the brief's own length (also capped when saved).
  if (typeof out.pastedLength === "number" && typeof out.chars === "number") {
    out.pastedLength = Math.min(out.pastedLength, out.chars);
  }
  return out;
}

/** `brief_version` is last so earlier analysis scripts keep their column positions. */
export const MESSAGES_HEADER = [
  "team",
  "participant",
  "role",
  "created_at",
  "text",
  "brief_version",
] as const;
export const EVENTS_HEADER = ["team", "participant", "type", "at", "data"] as const;
export const PARTICIPANTS_HEADER = ["participant", "team", "consent_date"] as const;

export function messagesCsv(input: WorkshopExportInput, p = assignPseudonyms(input)): string {
  const rows = byTeamCreated(input.teams).flatMap((t) =>
    consentedMessages(t.messages, p.agreed).map((m) => [
      p.team.get(t.team.id) ?? "",
      m.role === "student" ? (p.participant.get(m.authorUid ?? "") ?? "") : "",
      m.role,
      iso(m.createdAt),
      m.text,
      m.briefVersionId ?? "",
    ]),
  );
  return toCsv(MESSAGES_HEADER, rows);
}

export function eventsCsv(input: WorkshopExportInput, p = assignPseudonyms(input)): string {
  const ids = identifiersOf(input);
  const rows = byTeamCreated(input.teams).flatMap((t) =>
    consentedEvents(t, p.agreed).map((e) => [
      p.team.get(t.team.id) ?? "",
      e.authorUid === null ? "" : (p.participant.get(e.authorUid) ?? ""),
      e.type,
      iso(e.at),
      JSON.stringify(sanitizeEventData(e.data, ids)),
    ]),
  );
  return toCsv(EVENTS_HEADER, rows);
}

export function participantsCsv(input: WorkshopExportInput, p = assignPseudonyms(input)): string {
  const users = new Map(input.users.map((u) => [u.uid, u]));
  const teamOf = new Map<string, ExportTeam>();
  for (const t of byTeamCreated(input.teams)) {
    for (const uid of t.team.memberIds) if (!teamOf.has(uid)) teamOf.set(uid, t);
  }
  // Map insertion order is the pseudonym order (P001, P002...).
  const rows = [...p.participant.entries()]
    .filter(([uid]) => p.agreed.has(uid))
    .map(([uid, participant]) => {
      const t = teamOf.get(uid);
      const at = users.get(uid)?.researchConsent?.at ?? 0;
      return [participant, t ? (p.team.get(t.team.id) ?? "") : "", at ? iso(at).slice(0, 10) : ""];
    });
  return toCsv(PARTICIPANTS_HEADER, rows);
}

/**
 * The questionnaire file is WIDE: `team,participant,<one column per item id, definition
 * order>,submitted_at`.
 */
export function questionnaireHeader(itemIds: readonly string[]): string[] {
  return ["team", "participant", ...itemIds, "submitted_at"];
}

/**
 * One row per consenting student who submitted, in pseudonym order (P001...), one column per item
 * of the definition (values `agree` / `disagree`; empty only for an item a stored submission lacks,
 * which the server no longer accepts). Answers to ids no longer in the definition are not
 * exported. A non-consenting or skipped student has no row; a student who is no longer in any team
 * of the workshop has no pseudonym and is left out. Never names, emails or uids.
 */
export function questionnaireCsv(
  input: WorkshopExportInput,
  itemIds: readonly string[],
  p = assignPseudonyms(input),
): string {
  const byUid = new Map((input.questionnaires ?? []).map((q) => [q.uid, q]));
  const rows = [...p.participant.entries()]
    .filter(([uid]) => p.agreed.has(uid) && byUid.has(uid))
    .flatMap(([uid, participant]) => {
      const q = byUid.get(uid);
      if (!q) return [];
      return [
        [
          p.team.get(q.teamId) ?? "",
          participant,
          ...itemIds.map((id) => (Object.hasOwn(q.answers, id) ? (q.answers[id] ?? "") : "")),
          iso(q.submittedAt),
        ],
      ];
    });
  return toCsv(questionnaireHeader(itemIds), rows);
}
