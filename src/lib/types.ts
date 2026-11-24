// Shared domain types for Phase 1. This file is the contract between the UI track and the
// logic track (see docs/phase-1-contract.md). Change it only through the Team Lead.
// All timestamps are epoch milliseconds; the data layer converts Firestore Timestamps.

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
  "empathy-explorer", // locked until stage logic exists (later phase)
  "idea-storm", // locked until stage logic exists (later phase)
] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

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
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  stage: StageId;
  completedStages: StageId[];
  xp: number;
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
}

/** What the chat UI renders: persisted messages plus local, not-yet-saved state. */
export type ChatMessageStatus = PersistedMessageStatus | "sending" | "streaming" | "failed";
export interface ChatMessage extends Omit<Message, "status"> {
  status: ChatMessageStatus;
}

export type ChatErrorCode =
  "unauthorized" | "rate_limited" | "model_unavailable" | "invalid_request" | "network" | "unknown";

/** POST /api/chat request body. The ID token goes in `Authorization: Bearer <token>`. */
export interface ChatRequestBody {
  conversationId: string; // generated on the client (Firestore auto-id), created on first message
  messageId: string; // generated on the client; resending the same id is idempotent
  text: string;
}

/** POST /api/chat response: newline-delimited JSON, one event per line. */
export type ChatStreamEvent =
  | { type: "delta"; text: string }
  | {
      type: "done";
      messageId: string; // id of the saved companion message
      xp: number; // conversation xp after this turn
      unlockedBadges: BadgeId[]; // newly unlocked by this turn (usually empty)
    }
  | { type: "error"; code: ChatErrorCode };

export type LoadStatus = "loading" | "ready" | "error";

// ---- Hook signatures (single import point: "@/lib/hooks") ----

export interface UseAuthResult {
  status: "loading" | "signed-out" | "signed-in";
  user: UserProfile | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

export interface UseConversationsResult {
  status: LoadStatus;
  conversations: Conversation[]; // newest first
}

export interface UseConversationResult {
  status: LoadStatus;
  conversation: Conversation | null; // null while loading or for a not-yet-saved new chat
}

export interface UseChatResult {
  status: LoadStatus;
  messages: ChatMessage[]; // persisted + optimistic + the streaming reply
  isStreaming: boolean;
  error: ChatErrorCode | null; // set after a failed send; the student message stays in `messages`
  send: (text: string) => Promise<void>;
  stop: () => void;
  retry: () => Promise<void>; // resends the failed message with the same messageId
  /** Badges unlocked by the latest turn; the UI plays the celebration, then calls dismiss. */
  newBadges: BadgeId[];
  dismissNewBadges: () => void;
}
