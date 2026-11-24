// Raw document data -> domain types. Tolerant of missing fields (defaults) and of both
// Firestore Timestamps (client listeners) and epoch ms numbers (DocStore), so it is shared.
import {
  BADGE_IDS,
  STAGES,
  type Conversation,
  type Message,
  type StageId,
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
const isStage = (value: unknown): value is StageId =>
  typeof value === "string" && (STAGES as readonly string[]).includes(value);

export function toMessage(id: string, data: DocData): Message {
  return {
    id,
    role: data.role === "companion" ? "companion" : "student",
    text: str(data.text),
    createdAt: toMillis(data.createdAt),
    status: data.status === "stopped" ? "stopped" : "complete",
  };
}

export function toConversation(id: string, data: DocData): Conversation {
  const completed = Array.isArray(data.completedStages) ? data.completedStages.filter(isStage) : [];
  return {
    id,
    title: str(data.title),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    messageCount: num(data.messageCount),
    stage: isStage(data.stage) ? data.stage : "empathy",
    completedStages: completed,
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
