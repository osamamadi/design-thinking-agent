// Shared domain types for Phase 1. This file is the contract between the UI track and the
// logic track (see docs/phase-1-contract.md). Change it only through the Team Lead.
// All timestamps are epoch milliseconds; the data layer converts Firestore Timestamps.

// Project Brief (Phase 5, docs/phase-5-contract.md).
import type { Brief, BriefPointer } from "./brief/types";
import type { WireframeSpec } from "./wireframe/types";
export * from "./brief/types";

export const STAGES = [
  "empathy",
  "define",
  "ideate-divergent",
  "ideate-convergent",
  "prototype",
  "test",
] as const;
export type StageId = (typeof STAGES)[number];

export const BADGE_IDS = [
  "first-answer", // unlocks: first student message sent
  "ten-messages", // unlocks: 10 student messages sent (placeholder rule)
  "empathy-explorer", // unlocks: persona saved + the team named its source of information
  "problem-defined", // unlocks: the team's own problem (HMW) saved
  "idea-storm", // unlocks: 8+ ideas, at least half by the team
  "reasoned-decision", // unlocks: chosen idea with the team's justification
] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

/** Set by the server from ADMIN_EMAILS; the client can never write it. */
export type UserRole = "student" | "admin";

/** The student's research choice (docs/phase-3-contract.md). Written by POST /api/consent only. */
export interface ResearchConsent {
  agreed: boolean;
  at: number;
}

/** The workshop the student joined with a join code. Written by POST /api/workshop/join only. */
export interface ActiveWorkshop {
  id: string;
  name: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  onboardingCompleted: boolean;
  createdAt: number;
  stats: { studentMessages: number };
  /** Unlocked badges only; a missing id means locked. */
  badges: Partial<Record<BadgeId, { unlockedAt: number }>>;
  /** `student` until the server has set it (first sign-in / first API call). */
  role: UserRole;
  /** null = the student has not seen the consent screen yet. */
  researchConsent: ResearchConsent | null;
  /** null = the student has not joined a workshop yet. */
  activeWorkshop: ActiveWorkshop | null;
}

/** How hard the companion holds back, computed on the server (docs/phase-2-contract.md). */
export type Intensity = "HIGH" | "MEDIUM" | "LOW";

export type StageInitiator = "agent" | "student";

export interface StageHistoryEntry {
  from: StageId;
  to: StageId;
  at: number;
  initiatedBy: StageInitiator;
  /** The brief version in use at this move; null / absent = none. */
  briefVersionId?: string | null;
  /** Messages (student + companion) exchanged in `from` before leaving it. */
  messagesInStage: number;
}

/** The persona as the student wrote it; the companion only summarises their words. */
export interface PersonaArtifact {
  content: string;
  updatedAt: number;
  /** 1 for the first save, +1 for every later save (research event `artifact_saved`). */
  version: number;
}

/** Three-step scale the team uses to rate an idea (docs/phase-4-contract.md). */
export type Level = "low" | "medium" | "high";

interface ArtifactVersion {
  updatedAt: number;
  /** 1 for the first save, +1 for every later save. */
  version: number;
}

/** The team's problem definition: its own How-Might-We sentence, main value and stakeholder. */
export interface ProblemArtifact extends ArtifactVersion {
  hmw: string;
  mainValue: string;
  stakeholder: string;
}

export interface ValueItem {
  value: string;
  stakeholder: string;
  /** 1 = most important. */
  priority: number;
}
export interface ValuesArtifact extends ArtifactVersion {
  items: ValueItem[];
}

export interface IdeaItem {
  /** Server generated and stable ("i1", "i2", ...). */
  id: string;
  text: string;
  author: "team" | "companion";
  /** First name of the student who wrote it (team ideas). */
  authorName?: string;
  createdAt: number;
}
export interface IdeasArtifact extends ArtifactVersion {
  items: IdeaItem[];
}

export interface IdeaRating {
  ideaId: string;
  desirability: Level;
  feasibility: Level;
  viability: Level;
  innovation: Level;
  complexity: Level;
  ratedBy: "team";
}
/** One entry per idea; rating an idea again replaces its entry. */
export interface RatingsArtifact extends ArtifactVersion {
  items: IdeaRating[];
}

export interface ChosenIdeaArtifact extends ArtifactVersion {
  ideaId: string;
  justification: string;
}

// ---- Prototype and Test (docs/must-list-contract.md) ----

/** What the team will build and test, in its own words (Prototype). */
export interface PrototypePlanArtifact extends ArtifactVersion {
  description: string;
  users: string;
  task: string;
  testGoal: string;
  successSignal: string;
}

/** One saved wireframe (a JSON spec drawn by our own renderer; never HTML or code). */
export interface WireframeVersion {
  /** Server generated and stable ("w1", "w2", ...). */
  id: string;
  /** 1 for the first version, +1 for each later one. */
  number: number;
  spec: WireframeSpec;
  author: "companion" | "team";
  /** First name of the student who edited it (team versions). */
  authorName?: string;
  changeNote: string;
  createdAt: number;
}
export interface WireframesArtifact extends ArtifactVersion {
  items: WireframeVersion[];
}

/** A stakeholder reaction the companion imagined. Always shown as a simulation, never as evidence. */
export interface SimulatedReaction {
  id: string;
  stakeholder: string;
  designDecision: string;
  reaction: string;
  /** How the team can check it with the real customer. */
  checkQuestion: string;
  /** The wireframe it reacts to; null when none. */
  wireframeId: string | null;
  createdAt: number;
}
export interface SimulationsArtifact extends ArtifactVersion {
  items: SimulatedReaction[];
}

export interface TestQuestion {
  id: string;
  question: string;
  stakeholder?: string;
  authorName?: string;
  createdAt: number;
}
export interface TestQuestionsArtifact extends ArtifactVersion {
  items: TestQuestion[];
}

export type FeedbackKind = "quote" | "observed_behaviour";
/** Feedback from a real person, as the team reports it (the server cannot verify the meeting). */
export interface TestFeedbackItem {
  id: string;
  stakeholder: string;
  feedback: string;
  kind: FeedbackKind;
  /** Soft warning: saved anyway; the companion digs deeper. */
  warning?: "vague";
  authorName?: string;
  createdAt: number;
}
export interface TestFeedbackArtifact extends ArtifactVersion {
  items: TestFeedbackItem[];
}

export type ChangeDecisionKind = "accepted" | "rejected" | "modified";
export interface ChangeDecision {
  id: string;
  feedbackId: string;
  change: string;
  decision: ChangeDecisionKind;
  reason: string;
  authorName?: string;
  createdAt: number;
}
export interface ChangeDecisionsArtifact extends ArtifactVersion {
  items: ChangeDecision[];
}

/** Accumulated outputs of the stages (server-written only). */
export interface Artifacts {
  persona?: PersonaArtifact;
  problem?: ProblemArtifact;
  values?: ValuesArtifact;
  ideas?: IdeasArtifact;
  ratings?: RatingsArtifact;
  chosenIdea?: ChosenIdeaArtifact;
  prototypePlan?: PrototypePlanArtifact;
  wireframes?: WireframesArtifact;
  simulations?: SimulationsArtifact;
  testQuestions?: TestQuestionsArtifact;
  testFeedback?: TestFeedbackArtifact;
  changeDecisions?: ChangeDecisionsArtifact;
}

/** Where the team's information about its users comes from. */
export const EVIDENCE_SOURCES = ["interviews", "observations", "data"] as const;
export type EvidenceSource = (typeof EVIDENCE_SOURCES)[number];

/** The team said (in its own words) that its information comes from real people or data. */
export interface EvidenceRecord {
  source: EvidenceSource;
  recordedAt: number;
  /** Where the record came from; absent (older data) = "chat". */
  origin?: "chat" | "brief";
}

/** The companion suggested moving on; waits for the student to confirm or dismiss. */
export interface PendingTransition {
  to: StageId;
  reason: string;
  suggestedAt: number;
}

// ---- Workshops, teams, projects (Phase 3) ----

export type WorkshopStatus = "open" | "closed";

export interface Workshop {
  id: string;
  name: string;
  /** 6 digits, numbers only (leading zeros allowed). Unique across workshops. */
  joinCode: string;
  status: WorkshopStatus;
  createdBy: string;
  createdAt: number;
}

/** What the UI needs to show a member (denormalised on the team, because users are private). */
export interface TeamMember {
  uid: string;
  name: string;
  photoURL: string | null;
}

export interface Team {
  id: string;
  workshopId: string;
  name: string;
  /** The room has a password (stored hashed in the server-only `roomSecrets` doc). False for rooms migrated from codes. */
  passwordSet: boolean;
  /** 1-4 (the server refuses a 5th). The target is 2-4; a team of one is allowed. */
  memberIds: string[];
  members: TeamMember[];
  /** The team's current project (one team = one project for now). */
  projectId: string;
  /** Companion replies counted today (Asia/Jerusalem day, "YYYY-MM-DD"); server-written. */
  dailyReplies: { day: string; count: number };
  /**
   * Mirrors the workshop status (the admin close / reopen writes it on every team of the workshop), so the
   * browser's team listener can move students to the end screen. Missing = false.
   */
  workshopClosed?: boolean;
  createdBy: string;
  createdAt: number;
}

/** The companion is answering this student message; every member's composer is disabled. */
export interface ReplyInProgress {
  messageId: string;
  authorUid: string;
  startedAt: number;
}

/** A lock older than this is ignored (a crashed server never clears it). */
export const REPLY_LOCK_TTL_MS = 120_000;
/** Companion replies per team per day (Asia/Jerusalem calendar day). */
export const DAILY_REPLY_LIMIT = 100;

/** One shared project per team. Stage fields are written by the server only. */
export interface Project {
  id: string;
  teamId: string;
  workshopId: string;
  /** Denormalised copy of team.memberIds, kept in sync in the same transaction (rules read it). */
  memberIds: string[];
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  stage: StageId;
  stageEnteredAt: number;
  stageHistory: StageHistoryEntry[];
  completedStages: StageId[];
  /** Meaningful student replies to a companion question, in the current stage. */
  questionsAnsweredInStage: number;
  /** Messages (student + companion) in the current stage. */
  messagesInStage: number;
  artifacts: Artifacts;
  /** Set by the server (record_evidence) once the team named a source; null = never did. */
  evidence: EvidenceRecord | null;
  pendingTransition: PendingTransition | null;
  /** How many times the team asked the companion to do the work (flag_shortcut_request). */
  shortcutRequests: number;
  xp: number;
  /** Lock while the companion answers; null when idle. */
  replyInProgress: ReplyInProgress | null;
  /** uid -> epoch ms of that member's latest student message (for `session_start` events). */
  memberActivity: Record<string, number>;
  /** Pointer to the saved brief (its text is server-only); null = no brief. */
  brief: BriefPointer | null;
  /** When the companion was told to ask the brief origin question; null = not yet. */
  briefOriginAskedAt: number | null;
}

// ---- Research events (Step 6) ----

export const EVENT_TYPES = [
  "message_sent",
  "stage_transition",
  "transition_suggested",
  "transition_declined",
  "shortcut_request",
  "artifact_saved",
  "session_start",
  "brief_saved",
  "brief_origin_asked",
  "wireframe_version", // data: author ("companion" | "team"), number, components, stage
  "text_warning", // data: kind ("vague_feedback"), stage
  "questionnaire_submitted", // data: answered (number of items answered)
  // Track B (docs/simplify-contract.md): one per model call; counts only, never text, and not in
  // the CSV export allow-list. data: stage, call (1-based), inputTokens, outputTokens,
  // thoughtsTokens, cachedTokens.
  "model_usage",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type EventValue = string | number | boolean;

/** `projects/{id}/events/{eventId}`. `data` holds the per-type fields of docs/phase-3-contract.md. */
export interface ProjectEvent {
  id: string;
  type: EventType;
  at: number;
  /** The student who caused it; null for events the companion/server caused on its own. */
  authorUid: string | null;
  data: Record<string, EventValue>;
}

export type MessageRole = "student" | "companion";
/** `stopped` = the student pressed stop; the partial text was kept. */
export type PersistedMessageStatus = "complete" | "stopped";

export interface Message {
  id: string;
  role: MessageRole;
  text: string;
  createdAt: number;
  status: PersistedMessageStatus;
  /** The brief version in use for this message; null / absent = none. */
  briefVersionId?: string | null;
  /** Student messages only. */
  authorUid?: string;
  authorName?: string;
}

/** What the chat UI renders: persisted messages plus local, not-yet-saved state. */
export type ChatMessageStatus = PersistedMessageStatus | "sending" | "streaming" | "failed";
export interface ChatMessage extends Omit<Message, "status"> {
  status: ChatMessageStatus;
}

export type ChatErrorCode =
  | "unauthorized"
  | "rate_limited" // the model provider is rate limiting
  | "model_unavailable"
  | "invalid_request"
  | "network"
  | "unknown"
  | "forbidden" // 403: not a member of this project's team
  | "not_found" // 404: unknown project
  | "reply_in_progress" // 409: the companion is still answering another message
  | "daily_limit" // 429: the team used its DAILY_REPLY_LIMIT companion replies today
  | "workshop_closed"; // 409: the admin closed the workshop; the students see the end screen

/** POST /api/chat request body. The ID token goes in `Authorization: Bearer <token>`. */
export interface ChatRequestBody {
  projectId: string; // the team's project; the caller must be a member of its team
  messageId: string; // generated on the client; resending the same id is idempotent
  text: string;
  /** Text was pasted into the composer while writing this message (research signal). */
  pasted?: boolean;
  /** Characters pasted (capped at the text length); 0 when `pasted` is false. */
  pastedLength?: number;
}

/** POST /api/chat response: newline-delimited JSON, one event per line. */
export type ChatStreamEvent =
  | { type: "delta"; text: string }
  | {
      type: "done";
      messageId: string; // id of the saved companion message
      xp: number; // project xp after this turn
      unlockedBadges: BadgeId[]; // newly unlocked by this turn (usually empty)
    }
  | { type: "error"; code: ChatErrorCode };

/** POST /api/stage request body (ID token in `Authorization: Bearer <token>`). */
export type StageActionBody = { projectId: string } & (
  | { action: "confirm" } // accept the pending transition suggested by the companion
  | { action: "dismiss" } // "not yet": clear the pending transition
  | { action: "back"; to: StageId } // move to any EARLIER stage
);

export type StageErrorCode = ChatErrorCode | "not_allowed";

/** POST /api/stage response (JSON). HTTP status: 200 ok, 400/401/403/404/500 otherwise. */
export type StageActionResult = { ok: true; stage: StageId } | { ok: false; code: StageErrorCode };

export type LoadStatus = "loading" | "ready" | "error";

// ---- Hook signatures (single import point: "@/lib/hooks") ----

/** useAuth().user: the profile with the EFFECTIVE role (see SessionResult) + the real one. */
export interface AuthUser extends UserProfile {
  /** The real (stored) role; differs from `role` only while an admin views as a student. */
  realRole: UserRole;
}

export interface UseAuthResult {
  status: "loading" | "signed-out" | "signed-in";
  user: AuthUser | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

export interface UseTeamResult {
  status: LoadStatus;
  /** null = the student has no team in the active workshop (yet). */
  team: Team | null;
}

export interface UseProjectResult {
  status: LoadStatus;
  project: Project | null;
}

export interface UseStageActionsResult {
  /** True while a stage request is in flight. */
  pending: boolean;
  error: StageErrorCode | null;
  /** Each resolves true on success. Failures set `error` (never throw). */
  confirmTransition: () => Promise<boolean>;
  dismissTransition: () => Promise<boolean>;
  goBack: (to: StageId) => Promise<boolean>;
  clearError: () => void;
}

export interface SendMeta {
  pasted: boolean;
  pastedLength: number;
}

export interface UseChatResult {
  status: LoadStatus;
  messages: ChatMessage[]; // persisted (live, from every member) + optimistic + the streaming reply
  isStreaming: boolean; // THIS browser is receiving a reply
  /** Someone in the team (maybe this browser) is waiting for the companion: disable the composer. */
  busy: boolean;
  /** Another member's message is being answered (show the "companion is answering" note). */
  answeringForOther: boolean;
  error: ChatErrorCode | null; // set after a failed send; the student message stays in `messages`
  send: (text: string, meta?: SendMeta) => Promise<void>;
  stop: () => void;
  retry: () => Promise<void>; // resends the failed message with the same messageId
  /** Badges unlocked by the latest turn; the UI plays the celebration, then calls dismiss. */
  newBadges: BadgeId[];
  dismissNewBadges: () => void;
}

// ---- Student flow (Step 4): consent -> workshop -> team -> project ----

/** "end" = the team's workshop is closed: summary and questionnaire (docs/must-list-contract.md). */
export type FlowStep = "consent" | "workshop" | "team" | "end" | "ready";

export type FlowErrorCode =
  | "unauthorized"
  | "invalid_request"
  | "forbidden" // role not allowed
  | "not_found" // wrong workshop join code, or a room / workshop that does not exist
  | "wrong_password" // wrong room password
  | "invalid_password" // not 4-64 characters after trim
  | "room_not_open" // the room has no password yet (migrated room): nobody can join it
  | "too_many_attempts" // throttled after repeated wrong codes; see `retryAfterSec`
  | "not_in_team" // leaving a room the caller is not in
  | "workshop_closed"
  | "no_workshop" // creating/joining a team before joining a workshop
  | "team_full" // 4 members already
  | "already_in_team" // one team per workshop
  | "name_taken" // another room of the workshop has this name (trim, spaces, NFC, case-folded)
  | "unknown";

export type FlowResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; code: FlowErrorCode; retryAfterSec?: number };

/**
 * POST /api/session -> the server's view of the caller (and it sets users/{uid}.role).
 * `role` is the EFFECTIVE role (lowered by a real admin's `x-view-as` header); `realRole` is the
 * stored one (the client shows the "view as" switcher only when it is admin).
 */
export type SessionResult = FlowResult<{ role: UserRole; realRole: UserRole }>;
/** POST /api/consent { agreed } */
export type ConsentResult = FlowResult;
/** POST /api/workshop/join { joinCode } */
export type JoinWorkshopResult = FlowResult<{ workshop: ActiveWorkshop }>;
/**
 * POST /api/team (docs/rooms-contract.md, v2). Rooms are locked with a password the creator chooses
 * (4-64 characters after trim, stored only as a scrypt hash, never returned). `leave` reports whether
 * the room was auto-deleted (no messages and no members left). `set_password` is for any member.
 */
export type TeamActionBody =
  | { action: "create"; name: string; password: string }
  | { action: "join"; teamId: string; password: string }
  | { action: "leave" }
  | { action: "set_password"; password: string };
export type TeamActionResult = FlowResult<{
  teamId: string;
  projectId: string;
  deleted?: boolean;
}>;

/** One row of the room list. Never carries the code. */
export interface RoomSummary {
  id: string;
  name: string;
  /** First names of the members, join order. */
  firstNames: string[];
  memberCount: number;
  /** A password is set: students can try to enter. False = "not open yet" (migrated room). */
  open: boolean;
}
/** GET /api/rooms: the caller's active workshop rooms, oldest first (one summary doc read). */
export type RoomsResult = FlowResult<{ rooms: RoomSummary[]; updatedAt: number }>;

export interface UseStudentFlowResult {
  status: LoadStatus;
  /** The next screen the student must complete; "ready" = the app is open. Admins are always "ready". */
  step: FlowStep;
}

export interface UseFlowActionsResult {
  /** Each resolves with the server result; never throws (network errors -> { ok: false, code: "unknown" }). */
  saveConsent: (agreed: boolean) => Promise<ConsentResult>;
  joinWorkshop: (joinCode: string) => Promise<JoinWorkshopResult>;
  createTeam: (name: string, password: string) => Promise<TeamActionResult>;
  /** The room is chosen from the list, then its password is typed. */
  joinTeam: (teamId: string, password: string) => Promise<TeamActionResult>;
  leaveTeam: () => Promise<TeamActionResult>;
  /** Any member changes the room password (also sets the first one on a migrated room). */
  setRoomPassword: (password: string) => Promise<TeamActionResult>;
}

/**
 * Room list hook (import from "@/lib/hooks"). It polls GET /api/rooms ONLY while `enabled`
 * (the room-list screen is open and the student is not in a room) and the tab is visible.
 */
export interface UseRoomsResult {
  status: LoadStatus;
  rooms: RoomSummary[];
  error: FlowErrorCode | null;
  refresh: () => void;
}

// ---- Admin (Step 7): every /api/admin/* route checks the role on the server; others get 404 ----

export interface AdminWorkshopSummary {
  id: string;
  name: string;
  joinCode: string;
  status: WorkshopStatus;
  createdAt: number;
  teamCount: number;
}

export interface AdminTeamRow {
  teamId: string;
  projectId: string;
  name: string;
  passwordSet: boolean;
  memberNames: string[];
  /** For the admin move / remove controls. */
  members: { uid: string; name: string }[];
  stage: StageId;
  messageCount: number;
  shortcutRequests: number;
  /** Epoch ms of the latest message, or the team's createdAt when it has none. */
  lastActivityAt: number;
  hasPersona: boolean;
  /** The team has a brief with a real source and at least one quote or finding. */
  basedOnRealData: boolean;
}

export interface AdminWorkshopDetail {
  workshop: AdminWorkshopSummary;
  teams: AdminTeamRow[]; // latest activity first
}

export interface AdminTeamDetail {
  team: Pick<Team, "id" | "workshopId" | "name" | "passwordSet" | "members">;
  project: Pick<
    Project,
    | "id"
    | "stage"
    | "stageHistory"
    | "completedStages"
    | "artifacts"
    | "shortcutRequests"
    | "messageCount"
  >;
  messages: Message[]; // oldest first, with authors
  events: ProjectEvent[]; // oldest first
  brief: Brief | null;
}

export type AdminErrorCode =
  | "unauthorized"
  | "not_found"
  | "invalid_request"
  | "invalid_password" // a new room password is not 4-64 characters after trim
  | "team_full" // moving a student into a room that already has 4
  | "already_in_team" // moving a student who already is in the target room
  | "unknown";
export type AdminResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; code: AdminErrorCode };

export type ExportFile = "messages" | "events" | "participants" | "questionnaire";

/** Admin hooks (import from "@/lib/hooks"). Reads poll every 30 s; `refresh()` reloads now. */
export interface UseAdminResult<T> {
  status: LoadStatus;
  /** "not_found" = the caller is not allowed: render the 404 screen. */
  error: AdminErrorCode | null;
  data: T | null;
  refresh: () => void;
}

export interface UseAdminActionsResult {
  /** admin only; everyone else gets { ok: false, code: "not_found" } */
  createWorkshop: (name: string) => Promise<AdminResult<{ workshop: AdminWorkshopSummary }>>;
  setWorkshopStatus: (id: string, status: WorkshopStatus) => Promise<AdminResult>;
  /** Admin sets / resets a room's password (never readable afterwards). */
  resetRoomPassword: (teamId: string, password: string) => Promise<AdminResult>;
  /** Moves a student to another room of the same workshop (limit 4 still applies). */
  moveMember: (
    teamId: string,
    uid: string,
    toTeamId: string,
  ) => Promise<AdminResult<{ deleted: boolean }>>;
  /** Removes a student from a room; `deleted` = the room was auto-deleted (empty, no messages). */
  removeMember: (teamId: string, uid: string) => Promise<AdminResult<{ deleted: boolean }>>;
  /** Fetches the CSV with the ID token and saves it through the browser (admin only). */
  downloadExport: (workshopId: string, file: ExportFile) => Promise<AdminResult>;
}

// ---- Questionnaire and wireframe saving (docs/must-list-contract.md) ----

export const QUESTIONNAIRE_ANSWERS = ["agree", "disagree"] as const;
export type QuestionnaireAnswer = (typeof QUESTIONNAIRE_ANSWERS)[number];

/** One item of the paper's reflection questionnaire. */
export interface QuestionnaireItem {
  /** Short stable ASCII id; the stored answer key and the export column. Never reuse or renumber. */
  id: string;
  /** The paper's section heading in its ORIGINAL English wording (for example "Empathy"). */
  section: string;
  /** The item in its ORIGINAL English wording, exactly as the paper words it. */
  text: string;
  /** The Hebrew translation of `text`, shown under it. */
  he: string;
}

/** The questionnaire definition (src/lib/questionnaire/items.ts). `verified` = the owner's exact items are in. */
export interface QuestionnaireDefinition {
  source: string;
  verified: boolean;
  /** The two answer words exactly as the paper words them. */
  answerLabels: Record<QuestionnaireAnswer, string>;
  items: QuestionnaireItem[];
}

export type QuestionnaireErrorCode =
  | "unauthorized"
  | "forbidden"
  | "invalid_request"
  | "not_available" // the definition is not verified in production
  | "no_team"
  | "unknown";
export type QuestionnaireResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; code: QuestionnaireErrorCode };

/**
 * POST /api/questionnaire body. A submission must answer EVERY item of the definition (agree /
 * disagree), keyed by item id. Voluntary means the student may skip the whole questionnaire
 * (nothing is sent then), not that items may be left out.
 */
export interface QuestionnaireBody {
  answers: Record<string, QuestionnaireAnswer>;
}
/** GET /api/questionnaire: the caller's own saved answers (empty object = none yet). */
export type QuestionnaireState = QuestionnaireResult<{
  available: boolean;
  answers: Record<string, QuestionnaireAnswer>;
  submittedAt: number | null;
}>;

export interface UseQuestionnaireResult {
  status: LoadStatus;
  /** False in production while the definition is not verified: do not show the card. */
  available: boolean;
  answers: Record<string, QuestionnaireAnswer>;
  submittedAt: number | null;
  submit: (answers: Record<string, QuestionnaireAnswer>) => Promise<QuestionnaireResult>;
  refresh: () => void;
}

export type WireframeErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "invalid_request"
  | "workshop_closed"
  | "not_allowed" // wrong stage, or no plan / wireframe to edit yet
  | "invalid_spec"
  | "limit" // 20 versions
  | "conflict" // the base version is not the latest; `latest` carries it
  | "unknown";
export type WireframeSaveResult =
  | { ok: true; wireframe: WireframeVersion }
  | { ok: false; code: WireframeErrorCode; latest?: WireframeVersion };

/** POST /api/wireframe body (a team member's edit of labels and order). */
export interface WireframeSaveBody {
  projectId: string;
  baseWireframeId: string | null;
  spec: WireframeSpec;
}

export interface UseWireframeActionsResult {
  saving: boolean;
  /** Never throws; network errors resolve with `{ ok: false, code: "unknown" }`. */
  saveWireframe: (
    baseWireframeId: string | null,
    spec: WireframeSpec,
  ) => Promise<WireframeSaveResult>;
}

// ---- Track B (docs/simplify-contract.md): welcome back (presence) ----

/** A key of the saved work (the `type` of an `artifact_saved` event). */
export type ArtifactType = keyof Artifacts;

/** One thing that happened while the caller was away (from the project's events, no text). */
export interface SinceItem {
  kind: "artifact" | "stage";
  type?: ArtifactType;
  stage?: StageId;
  /** How many saves of this artifact type (artifact items only). */
  count?: number;
}

export type PresenceErrorCode = "unauthorized" | "forbidden" | "no_team" | "unknown";

/** POST /api/presence response. `previousSeenAt` null = the caller's first visit. */
export type PresenceResult =
  | { ok: true; previousSeenAt: number | null; since: SinceItem[] }
  | { ok: false; code: PresenceErrorCode };

/** One line of the welcome-back card: what the team should do next (texts live in the UI). */
export type NextStepKey =
  | "empathy_source"
  | "empathy_persona"
  | "empathy_move_on"
  | "define_value"
  | "define_hmw"
  | "define_move_on"
  | "divergent_more_ideas"
  | "divergent_move_on"
  | "convergent_rate"
  | "convergent_choose"
  | "convergent_move_on"
  | "prototype_describe"
  | "prototype_wireframe"
  | "prototype_what_to_test"
  | "test_questions"
  | "test_feedback"
  | "test_finish";

export type WelcomeCheckKey = "persona" | "problem" | "ideas" | "chosen" | "wireframe";

export interface WelcomeSummary {
  stage: StageId;
  doneStages: StageId[];
  checks: { key: WelcomeCheckKey; done: boolean; progress?: { have: number; need: number } }[];
  /** ONE line: the first missing step of the current stage. */
  next: { key: NextStepKey; params?: Record<string, number> };
}
