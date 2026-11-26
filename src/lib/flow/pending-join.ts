// A workshop join code from a link / QR (`/join/<code>`) kept across sign-in, onboarding and
// consent (docs/rooms-contract.md, "Join by link / QR"). Client only, never throws.
// SECURITY: only a validated 6-digit code is ever stored (never a URL or anything else).
import { isValidCode, JOIN_CODE_LENGTH } from "@/lib/data/code-format";

export const PENDING_JOIN_KEY = "dta.pendingJoin";
/** A saved code older than this is ignored (and removed). */
export const PENDING_JOIN_TTL_MS = 60 * 60 * 1000;

/** The part of `Storage` used here (injectable for tests). */
export type PendingStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): PendingStorage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null; // blocked storage throws on access
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** For useSyncExternalStore: called after every save / take / clear / hold change. */
export function subscribePendingJoin(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read(storage: PendingStorage, now: number): string | null {
  const raw = storage.getItem(PENDING_JOIN_KEY);
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { code?: unknown; savedAt?: unknown };
    const { code, savedAt } = value ?? {};
    const age = typeof savedAt === "number" ? now - savedAt : NaN;
    if (typeof code === "string" && isValidCode(code, JOIN_CODE_LENGTH)) {
      if (age >= 0 && age <= PENDING_JOIN_TTL_MS) return code;
    }
  } catch {
    // not JSON: drop it below
  }
  storage.removeItem(PENDING_JOIN_KEY); // expired or malformed
  return null;
}

/** Saves the code (exactly 6 ASCII digits, else nothing is stored). Returns whether it was saved. */
export function savePendingJoin(
  code: string,
  now = Date.now(),
  storage = defaultStorage(),
): boolean {
  if (!storage || !isValidCode(code, JOIN_CODE_LENGTH)) return false;
  try {
    storage.setItem(PENDING_JOIN_KEY, JSON.stringify({ code, savedAt: now }));
  } catch {
    return false; // quota / blocked
  }
  notify();
  return true;
}

/** The saved code if it is still valid, without removing it. */
export function peekPendingJoin(now = Date.now(), storage = defaultStorage()): string | null {
  if (!storage) return null;
  try {
    return read(storage, now);
  } catch {
    return null;
  }
}

/** The saved code if it is still valid; it is removed either way. */
export function takePendingJoin(now = Date.now(), storage = defaultStorage()): string | null {
  const code = peekPendingJoin(now, storage);
  clearPendingJoin(storage);
  return code;
}

export function clearPendingJoin(storage = defaultStorage()): void {
  if (!storage) return;
  try {
    if (storage.getItem(PENDING_JOIN_KEY) === null) return;
    storage.removeItem(PENDING_JOIN_KEY);
  } catch {
    return;
  }
  notify();
}

// ---- The join-screen hold (memory only) ----
// While a taken code is being submitted (and after it failed), the student stays on /join even when
// they already have a workshop (a link to ANOTHER workshop while not in a room). The hold is tied
// to the workshop the student had when it started: once the active workshop changes (a join
// succeeded) it no longer applies. It also needs a mounted holder (the join screen).

let hold: { workshopId: string | null } | null = null;
let holders = 0;

export function holdJoinScreen(workshopId: string | null): void {
  hold = { workshopId };
  notify();
}

export function releaseJoinScreen(): void {
  if (!hold) return;
  hold = null;
  notify();
}

/**
 * The join screen mounts / unmounts a holder; the hold ends with the last one. The release waits
 * one task, so React's dev double-mount (unmount + mount right away) keeps the hold.
 */
export function addJoinScreenHolder(): () => void {
  holders += 1;
  return () => {
    holders = Math.max(0, holders - 1);
    setTimeout(() => {
      if (holders === 0) releaseJoinScreen();
    }, 0);
  };
}

/**
 * Whether the flow should send a student who already has a workshop (no room) to /join:
 * a valid pending code is saved, or the join screen holds for this same workshop.
 */
export function pendingJoinActive(
  activeWorkshopId: string | null,
  now = Date.now(),
  storage = defaultStorage(),
): boolean {
  if (hold && holders > 0 && hold.workshopId === activeWorkshopId) return true;
  return peekPendingJoin(now, storage) !== null;
}
