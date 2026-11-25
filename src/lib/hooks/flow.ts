"use client";

import { useCallback, useMemo } from "react";
import { acceptFlow, postFlow } from "@/lib/flow/client";
import { flowStep } from "@/lib/flow/step";
import type { UseFlowActionsResult, UseStudentFlowResult } from "@/lib/types";
import { useAuth, useFirebaseUser, useSessionChecked } from "./auth";
import { useMyTeam } from "./team";

/**
 * The next student-flow screen (consent -> workshop -> team -> ready). Staff and admin are
 * always "ready". Live: it follows the user doc and the team listener.
 */
export function useStudentFlow(): UseStudentFlowResult {
  const { user } = useAuth();
  const sessionChecked = useSessionChecked();
  const team = useMyTeam();
  return flowStep({
    user,
    sessionChecked,
    teamStatus: team.status,
    hasTeam: team.team !== null,
  });
}

/**
 * The student-flow actions (POST /api/consent, /api/workshop/join, /api/team). Each resolves with
 * the server result and never throws. The new state arrives through the live listeners
 * (useAuth().user, useMyTeam).
 */
export function useFlowActions(): UseFlowActionsResult {
  const user = useFirebaseUser();
  const getToken = useCallback(async () => (user ? user.getIdToken() : null), [user]);

  const saveConsent = useCallback(
    (agreed: boolean) => postFlow("/api/consent", { agreed }, getToken, acceptFlow.empty),
    [getToken],
  );
  const joinWorkshop = useCallback(
    (joinCode: string) =>
      postFlow("/api/workshop/join", { joinCode }, getToken, acceptFlow.workshop),
    [getToken],
  );
  const createTeam = useCallback(
    (name: string) => postFlow("/api/team", { action: "create", name }, getToken, acceptFlow.team),
    [getToken],
  );
  const joinTeam = useCallback(
    (teamCode: string) =>
      postFlow("/api/team", { action: "join", teamCode }, getToken, acceptFlow.team),
    [getToken],
  );

  return useMemo(
    () => ({ saveConsent, joinWorkshop, createTeam, joinTeam }),
    [saveConsent, joinWorkshop, createTeam, joinTeam],
  );
}
