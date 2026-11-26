// Wrong-code throttle (docs/rooms-contract.md "Throttle"). Server only. One doc per key in
// throttles/{key}: { fails, lockedUntil (epoch ms), updatedAt }.
//
// - 5 consecutive wrong tries -> locked 60 s; every further wrong try after an unlock doubles
//   the lock (60, 120, 240, 480, capped at 900 s). A right code resets the counter.
// - Race-safe: each try is counted UP FRONT, in the same transaction that checks the lock
//   (`beginAttempt`), so parallel requests can never squeeze more than 5 guesses past the limit.
//   A try that turns out right clears the counter again (`clearAttempts`).
// - While locked, the caller answers `too_many_attempts` without checking the code at all.
import { paths } from "./paths";
import type { DocStore } from "./store";

export const FREE_TRIES = 5;
export const BASE_LOCK_SEC = 60;
export const MAX_LOCK_SEC = 900;

export const throttleKeys = {
  /** Wrong ROOM codes of one student in one workshop. */
  room: (workshopId: string, uid: string) => `room_${workshopId}_${uid}`,
  /** Wrong WORKSHOP join codes of one student. */
  workshop: (uid: string) => `workshop_${uid}`,
};

/** Lock length after `fails` consecutive wrong tries (0 = not locked). */
export function lockSeconds(fails: number): number {
  if (fails < FREE_TRIES) return 0;
  return Math.min(BASE_LOCK_SEC * 2 ** (fails - FREE_TRIES), MAX_LOCK_SEC);
}

export type ThrottleGate = { allowed: true } | { allowed: false; retryAfterSec: number };

const count = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

/** Checks the lock and, when not locked, counts this try as wrong (cleared again on success). */
export function beginAttempt(store: DocStore, key: string, now: number): Promise<ThrottleGate> {
  const path = paths.throttle(key);
  return store.transaction(async (tx) => {
    const data = await tx.get(path);
    const lockedUntil = count(data?.lockedUntil);
    if (lockedUntil > now) {
      return { allowed: false, retryAfterSec: Math.ceil((lockedUntil - now) / 1000) } as const;
    }
    const fails = count(data?.fails) + 1;
    const lock = lockSeconds(fails);
    tx.set(path, { fails, lockedUntil: lock > 0 ? now + lock * 1000 : 0, updatedAt: now });
    return { allowed: true } as const;
  });
}

/** The code was right: forget the wrong tries. */
export function clearAttempts(store: DocStore, key: string): Promise<void> {
  return store.delete(paths.throttle(key));
}

export type Throttled<R> = { locked: true; retryAfterSec: number } | { locked: false; result: R };

/**
 * Runs `attempt` behind the throttle. `isWrong(result)` = the code was well-formed but wrong
 * (that try stays counted); any other outcome proves the code was right and clears the counter.
 */
export async function throttled<R>(
  store: DocStore,
  key: string,
  now: number,
  attempt: () => Promise<R>,
  isWrong: (result: R) => boolean,
): Promise<Throttled<R>> {
  const gate = await beginAttempt(store, key, now);
  if (!gate.allowed) return { locked: true, retryAfterSec: gate.retryAfterSec };
  const result = await attempt();
  if (!isWrong(result)) await clearAttempts(store, key);
  return { locked: false, result };
}
