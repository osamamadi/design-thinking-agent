// Raw document data -> domain types. Tolerant of missing fields (defaults) and of both
// Firestore Timestamps (client listeners) and epoch ms numbers (DocStore), so it is shared.
import { isStageId } from "@/lib/stage/order";
import {
  BADGE_IDS,
  EVENT_TYPES,
  EVIDENCE_SOURCES,
  type ActiveWorkshop,
  type EventType,
  type EventValue,
  type EvidenceRecord,
  type EvidenceSource,
  type Message,
  type PendingTransition,
  type Project,
  type ProjectEvent,
  type ReplyInProgress,
  type ResearchConsent,
  type StageHistoryEntry,
  type UserProfile,
  type UserRole,
} from "@/lib/types";
import { toArtifacts } from "./convert-artifacts";
import { toBriefPointer } from "./convert-brief";
import type { DocData } from "./store";

/** Anything with toMillis() (client or Admin Timestamp), a Date, or epoch ms. */
export function toMillis(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "object" && value !== null && "toMillis" in value) {
    const fn = (value as { toMillis: unknown }).toMillis;
    if (typeof fn === "function") return Number(fn.call(value));
  }
  return 0;
}

export const str = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;
export const num = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
export const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
const isStage = isStageId;

function toHistoryEntry(value: unknown): StageHistoryEntry[] {
  if (!isRecord(value) || !isStage(value.from) || !isStage(value.to)) return [];
  return [
    {
      from: value.from,
      to: value.to,
      at: toMillis(value.at),
      initiatedBy: value.initiatedBy === "agent" ? "agent" : "student",
      briefVersionId: briefVersionIdOf(value.briefVersionId),
      messagesInStage: num(value.messagesInStage),
    },
  ];
}

/** A stored brief version id; absent / empty (older documents) = null. */
const briefVersionIdOf = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;

function toEvidence(value: unknown): EvidenceRecord | null {
  if (!isRecord(value) || !(EVIDENCE_SOURCES as readonly unknown[]).includes(value.source)) {
    return null;
  }
  return {
    source: value.source as EvidenceSource,
    recordedAt: toMillis(value.recordedAt),
    // Older records have no origin: they came from the chat.
    origin: value.origin === "brief" ? "brief" : "chat",
  };
}

function toPendingTransition(value: unknown): PendingTransition | null {
  if (!isRecord(value) || !isStage(value.to)) return null;
  return { to: value.to, reason: str(value.reason), suggestedAt: toMillis(value.suggestedAt) };
}

function toReplyInProgress(value: unknown): ReplyInProgress | null {
  if (!isRecord(value) || typeof value.messageId !== "string") return null;
  return {
    messageId: value.messageId,
    authorUid: str(value.authorUid),
    startedAt: toMillis(value.startedAt),
  };
}

function toMemberActivity(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(value)) return out;
  // toMillis: a uid that happens to end in "At" is stored as a Timestamp by the admin store.
  for (const [uid, at] of Object.entries(value)) out[uid] = toMillis(at);
  return out;
}

export function toMessage(id: string, data: DocData): Message {
  const message: Message = {
    id,
    role: data.role === "companion" ? "companion" : "student",
    text: str(data.text),
    createdAt: toMillis(data.createdAt),
    status: data.status === "stopped" ? "stopped" : "complete",
    briefVersionId: briefVersionIdOf(data.briefVersionId),
  };
  if (message.role === "student") {
    if (typeof data.authorUid === "string") message.authorUid = data.authorUid;
    if (typeof data.authorName === "string") message.authorName = data.authorName;
  }
  return message;
}

export function toProject(id: string, data: DocData): Project {
  const completed = Array.isArray(data.completedStages) ? data.completedStages.filter(isStage) : [];
  const createdAt = toMillis(data.createdAt);
  return {
    id,
    teamId: str(data.teamId),
    workshopId: str(data.workshopId),
    memberIds: strings(data.memberIds),
    title: str(data.title),
    createdAt,
    updatedAt: toMillis(data.updatedAt),
    messageCount: num(data.messageCount),
    stage: isStage(data.stage) ? data.stage : "empathy",
    stageEnteredAt: data.stageEnteredAt === undefined ? createdAt : toMillis(data.stageEnteredAt),
    stageHistory: Array.isArray(data.stageHistory) ? data.stageHistory.flatMap(toHistoryEntry) : [],
    completedStages: completed,
    questionsAnsweredInStage: num(data.questionsAnsweredInStage),
    messagesInStage: num(data.messagesInStage),
    artifacts: toArtifacts(data.artifacts),
    evidence: toEvidence(data.evidence),
    pendingTransition: toPendingTransition(data.pendingTransition),
    shortcutRequests: num(data.shortcutRequests),
    xp: num(data.xp),
    replyInProgress: toReplyInProgress(data.replyInProgress),
    memberActivity: toMemberActivity(data.memberActivity),
    brief: toBriefPointer(data.brief),
    briefOriginAskedAt:
      data.briefOriginAskedAt === undefined || data.briefOriginAskedAt === null
        ? null
        : toMillis(data.briefOriginAskedAt),
  };
}

function isEventType(value: unknown): value is EventType {
  return (EVENT_TYPES as readonly unknown[]).includes(value);
}

/** Null for a document that is not a known event (never shown or exported). */
export function toProjectEvent(id: string, data: DocData): ProjectEvent | null {
  if (!isEventType(data.type)) return null;
  const eventData: Record<string, EventValue> = {};
  if (isRecord(data.data)) {
    for (const [key, value] of Object.entries(data.data)) {
      if (typeof value === "string" || typeof value === "boolean") eventData[key] = value;
      else if (typeof value === "number" && Number.isFinite(value)) eventData[key] = value;
    }
  }
  return {
    id,
    type: data.type,
    at: toMillis(data.at),
    authorUid: typeof data.authorUid === "string" ? data.authorUid : null,
    data: eventData,
  };
}

/** Anything but "admin" (including the removed "staff" role) reads as a student. */
function toRole(value: unknown): UserRole {
  return value === "admin" ? "admin" : "student";
}

function toConsent(value: unknown): ResearchConsent | null {
  if (!isRecord(value) || typeof value.agreed !== "boolean") return null;
  return { agreed: value.agreed, at: toMillis(value.at) };
}

function toActiveWorkshop(value: unknown): ActiveWorkshop | null {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id) return null;
  return { id: value.id, name: str(value.name) };
}

export function toUserProfile(uid: string, data: DocData): UserProfile {
  const stats = isRecord(data.stats) ? data.stats : {};
  const rawBadges = isRecord(data.badges) ? data.badges : {};
  const badges: UserProfile["badges"] = {};
  for (const id of BADGE_IDS) {
    const badge = rawBadges[id];
    if (isRecord(badge)) badges[id] = { unlockedAt: toMillis(badge.unlockedAt) };
  }
  return {
    uid,
    displayName: str(data.displayName),
    email: str(data.email),
    photoURL: typeof data.photoURL === "string" && data.photoURL ? data.photoURL : null,
    onboardingCompleted: data.onboardingCompleted === true,
    createdAt: toMillis(data.createdAt),
    stats: { studentMessages: num(stats.studentMessages) },
    badges,
    role: toRole(data.role),
    researchConsent: toConsent(data.researchConsent),
    activeWorkshop: toActiveWorkshop(data.activeWorkshop),
  };
}
