"use client";

import { useCallback, useEffect, useMemo } from "react";
import { acceptFlow, postFlow } from "@/lib/flow/client";
import { clearPendingJoin } from "@/lib/flow/pending-join";
import { flowStep } from "@/lib/flow/step";
import type { UseFlowActionsResult, UseStudentFlowResult } from "@/lib/types";
import { useAuth, useFirebaseUser, useSessionChecked } from "./auth";
import { usePendingJoinActive } from "./pending-join";
import { useMyTeam } from "./team";

/**
 * The next student-flow screen (consent -> workshop -> team -> ready). Admins are
 * always "ready". Live: it follows the user doc, the team listener and a pending join link
 * (a student with a workshop but no room is sent to /join while one is pending).
 * A pending join link is dropped as soon as the student is "ready" (already in a room).
 */
export function useStudentFlow(): UseStudentFlowResult {
  const { user } = useAuth();
  const sessionChecked = useSessionChecked();
  const team = useMyTeam();
  const pendingJoin = usePendingJoinActive(user?.activeWorkshop?.id ?? null);
  const result = flowStep({
    user,
    sessionChecked,
    teamStatus: team.status,
    hasTeam: team.team !== null,
    pendingJoin,
  });
  const ready = result.status === "ready" && result.step === "ready";
  useEffect(() => {
    if (ready) clearPendingJoin();
  }, [ready]);
  return result;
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
    (teamId: string, teamCode: string) =>
      postFlow("/api/team", { action: "join", teamId, teamCode }, getToken, acceptFlow.team),
    [getToken],
  );
  const leaveTeam = useCallback(
    () => postFlow("/api/team", { action: "leave" }, getToken, acceptFlow.team),
    [getToken],
  );

  return useMemo(
    () => ({ saveConsent, joinWorkshop, createTeam, joinTeam, leaveTeam }),
    [saveConsent, joinWorkshop, createTeam, joinTeam, leaveTeam],
  );
}
