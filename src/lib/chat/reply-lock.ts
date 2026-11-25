// The per-project reply lock (pure): while the companion answers one student message,
// `project.replyInProgress` is set and every other message is refused (409). A lock older than
// REPLY_LOCK_TTL_MS is ignored, so a crashed server never blocks a team for good.
import { REPLY_LOCK_TTL_MS, type ReplyInProgress } from "@/lib/types";

/** The lock is set and young enough to count. */
export function isLockActive(lock: ReplyInProgress | null, now: number): boolean {
  return lock !== null && now - lock.startedAt < REPLY_LOCK_TTL_MS;
}

/** A new message `messageId` must wait: an active lock held for ANOTHER message. */
export function isLockedForOther(
  lock: ReplyInProgress | null,
  messageId: string,
  now: number,
): boolean {
  return isLockActive(lock, now) && lock?.messageId !== messageId;
}

/** Only the turn that owns the lock may clear it. */
export function ownsLock(lock: ReplyInProgress | null, messageId: string): boolean {
  return lock?.messageId === messageId;
}

export function newLock(messageId: string, authorUid: string, now: number): ReplyInProgress {
  return { messageId, authorUid, startedAt: now };
}
