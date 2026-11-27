"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  addJoinScreenHolder,
  holdJoinScreen,
  peekPendingJoin,
  pendingJoinActive,
  releaseJoinScreen,
  subscribePendingJoin,
  takePendingJoin,
} from "@/lib/flow/pending-join";
import { useAuth } from "./auth";

/** Live: a join link is pending (or the join screen holds) for this active workshop. */
export function usePendingJoinActive(activeWorkshopId: string | null): boolean {
  return useSyncExternalStore(
    subscribePendingJoin,
    () => pendingJoinActive(activeWorkshopId),
    () => false,
  );
}

/**
 * For the /join screen: when a code from a join link is pending, takes it (it is removed) and calls
 * `onCode(code)` ONCE, as if the student had typed and submitted it. `onCode` resolves with the
 * join result: on success the flow moves on by itself; on failure the screen stays (with the
 * normal error) so the student can type a code, even when they already had a workshop.
 * Pass `enabled = gate === "show"` so nothing is submitted before the screen is really open.
 */
export function usePendingJoin(
  onCode: (code: string) => Promise<{ ok: boolean }>,
  enabled: boolean,
): void {
  const workshopId = useAuth().user?.activeWorkshop?.id ?? null;
  const latest = useRef(onCode);
  useEffect(() => {
    latest.current = onCode;
  });

  // The hold (see pending-join.ts) lives as long as the screen is mounted.
  useEffect(() => addJoinScreenHolder(), []);

  useEffect(() => {
    if (!enabled || peekPendingJoin() === null) return;
    // Hold first, then remove the code, so the flow never sees "nothing pending" in between.
    holdJoinScreen(workshopId);
    const code = takePendingJoin();
    if (!code) return releaseJoinScreen();
    latest.current(code).then(
      (result) => {
        if (result.ok) releaseJoinScreen();
      },
      () => undefined, // onCode should not throw; keep the screen with its own error state
    );
  }, [enabled, workshopId]);
}
