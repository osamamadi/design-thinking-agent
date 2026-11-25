"use client";

import { useCallback, useRef, useState } from "react";
import { requestStageAction } from "@/lib/stage/request";
import type { StageActionBody, StageErrorCode, StageId, UseStageActionsResult } from "@/lib/types";
import { useFirebaseUser } from "./auth";

type Action = { action: "confirm" } | { action: "dismiss" } | { action: "back"; to: StageId };

/**
 * Stage actions for the team's project via POST /api/stage (any member). The new stage arrives
 * through the project listener (useProject). One request at a time; never throws.
 */
export function useStageActions(projectId: string): UseStageActionsResult {
  const user = useFirebaseUser();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<StageErrorCode | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(
    async (action: Action): Promise<boolean> => {
      if (inFlight.current) return false;
      inFlight.current = true;
      setPending(true);
      setError(null);
      try {
        const body: StageActionBody = { projectId, ...action };
        const result = await requestStageAction(body, async () =>
          user ? user.getIdToken() : null,
        );
        if (!result.ok) {
          setError(result.code);
          return false;
        }
        return true;
      } catch (cause) {
        console.error("[useStageActions] request failed", cause);
        setError("unknown");
        return false;
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [projectId, user],
  );

  const confirmTransition = useCallback(() => run({ action: "confirm" }), [run]);
  const dismissTransition = useCallback(() => run({ action: "dismiss" }), [run]);
  const goBack = useCallback((to: StageId) => run({ action: "back", to }), [run]);
  const clearError = useCallback(() => setError(null), []);

  return { pending, error, confirmTransition, dismissTransition, goBack, clearError };
}
