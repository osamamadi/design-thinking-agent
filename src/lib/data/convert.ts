// Raw document data -> domain types. Tolerant of missing fields (defaults) and of both
// Firestore Timestamps (client listeners) and epoch ms numbers (DocStore), so it is shared.
import { isStageId } from "@/lib/stage/order";
import {
  BADGE_IDS,
  EVIDENCE_SOURCES,
  type Artifacts,
  type Conversation,
  type EvidenceRecord,
  type EvidenceSource,
  type Message,
  type PendingTransition,
  type StageHistoryEntry,
  type UserProfile,
} from "@/lib/types";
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

const str = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;
const num = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;
const isStage = isStageId;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function toHistoryEntry(value: unknown): StageHistoryEntry[] {
  if (!isRecord(value) || !isStage(value.from) || !isStage(value.to)) return [];
  return [
    {
      from: value.from,
      to: value.to,
      at: toMillis(value.at),
      initiatedBy: value.initiatedBy === "agent" ? "agent" : "student",
      messagesInStage: num(value.messagesInStage),
    },
  ];
}

function toArtifacts(value: unknown): Artifacts {
  const artifacts: Artifacts = {};
  const persona = isRecord(value) ? value.persona : undefined;
  if (isRecord(persona) && typeof persona.content === "string") {
    artifacts.persona = { content: persona.content, updatedAt: toMillis(persona.updatedAt) };
  }
  return artifacts;
}

function toEvidence(value: unknown): EvidenceRecord | null {
  if (!isRecord(value) || !(EVIDENCE_SOURCES as readonly unknown[]).includes(value.source)) {
    return null;
  }
  return { source: value.source as EvidenceSource, recordedAt: toMillis(value.recordedAt) };
}

function toPendingTransition(value: unknown): PendingTransition | null {
  if (!isRecord(value) || !isStage(value.to)) return null;
  return { to: value.to, reason: str(value.reason), suggestedAt: toMillis(value.suggestedAt) };
}

export function toMessage(id: string, data: DocData): Message {
  return {
    id,
    role: data.role === "companion" ? "companion" : "student",
    text: str(data.text),
    createdAt: toMillis(data.createdAt),
    status: data.status === "stopped" ? "stopped" : "complete",
  };
}

/** Older docs (Phase 1) lack the stage fields; they get the defaults of a new conversation. */
export function toConversation(id: string, data: DocData): Conversation {
  const completed = Array.isArray(data.completedStages) ? data.completedStages.filter(isStage) : [];
  const createdAt = toMillis(data.createdAt);
  return {
    id,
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
  };
}

export function toUserProfile(uid: string, data: DocData): UserProfile {
  const stats = (data.stats ?? {}) as Record<string, unknown>;
  const rawBadges = (data.badges ?? {}) as Record<string, unknown>;
  const badges: UserProfile["badges"] = {};
  for (const id of BADGE_IDS) {
    const badge = rawBadges[id];
    if (typeof badge === "object" && badge !== null) {
      badges[id] = { unlockedAt: toMillis((badge as Record<string, unknown>).unlockedAt) };
    }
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
  };
}
