// The room-list polling loop behind useRooms (no React, so the gating is unit-tested).
// Firestore read budget (docs/rooms-contract.md, "Polling"): GET /api/rooms runs ONLY while the
// screen enables it AND the tab is visible, every ROOMS_POLL_MS, one request at a time.
import type { RoomsResult } from "@/lib/types";

export const ROOMS_POLL_MS = 15_000;

/** The part of `document` the poller needs (injectable for tests). */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
}

export interface RoomsPollerOptions {
  enabled: boolean;
  load: () => Promise<RoomsResult>;
  onResult: (result: RoomsResult) => void;
  /** Defaults to `document` (none on the server: nothing runs). */
  visibility?: VisibilitySource | null;
  intervalMs?: number;
}

export interface RoomsPoller {
  /** Loads now (when visible); a call during a request runs once more right after it. */
  refresh: () => void;
  stop: () => void;
}

/**
 * Starts polling and returns its controls, or null when `enabled` is false (then nothing at all
 * runs: no request, no timer, no listener). Requests only go out while the tab is visible; the
 * list refreshes right away when the tab becomes visible again. After `stop()` nothing runs and
 * late answers are dropped.
 */
export function startRoomsPoller(options: RoomsPollerOptions): RoomsPoller | null {
  const visibility =
    options.visibility !== undefined
      ? options.visibility
      : typeof document === "undefined"
        ? null
        : document;
  if (!options.enabled || !visibility) return null;

  let stopped = false;
  let inFlight = false;
  let again = false;
  const visible = () => visibility.visibilityState === "visible";

  const run = async (): Promise<void> => {
    if (stopped || !visible()) return;
    if (inFlight) {
      again = true;
      return;
    }
    inFlight = true;
    let result: RoomsResult;
    try {
      result = await options.load();
    } catch {
      result = { ok: false, code: "unknown" };
    }
    inFlight = false;
    if (stopped) return;
    options.onResult(result);
    if (again) {
      again = false;
      void run();
    }
  };

  const timer = setInterval(() => void run(), options.intervalMs ?? ROOMS_POLL_MS);
  const onVisibility = () => void run();
  visibility.addEventListener("visibilitychange", onVisibility);
  void run();

  return {
    refresh: () => void run(),
    stop: () => {
      stopped = true;
      clearInterval(timer);
      visibility.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
