"use client";

import { useCallback, useEffect, useMemo } from "react";
import { acceptFlow, postFlow, teamBody } from "@/lib/flow/client";
import { clearPendingJoin } from "@/lib/flow/pending-join";
import { flowStep } from "@/lib/flow/step";
import type { UseFlowActionsResult, UseStudentFlowResult } from "@/lib/types";
import { useAuth, useFirebaseUser, useSessionChecked } from "./auth";
import { useMyTeam } from "./team";

/**
 * The next student-flow screen (consent -> team -> ready, or "end" while the team's workshop is
 * closed: the team listener carries `workshopClosed`). Admins are always "ready". Live: it follows
 * the user doc and the team listener (scoped to the default workshop).
 * DISABLED (docs/DISABLED-FEATURES.md): join links (`usePendingJoinActive`) no longer route the
 * student to /join; a stale stored link is simply dropped.
 */
export function useStudentFlow(): UseStudentFlowResult {
  const { user } = useAuth();
  const sessionChecked = useSessionChecked();
  const team = useMyTeam();
  const result = flowStep({
    user,
    sessionChecked,
    teamStatus: team.status,
    hasTeam: team.team !== null,
    workshopClosed: team.team?.workshopClosed === true,
  });
  const ready = result.status === "ready" && result.step === "ready";
  useEffect(() => {
    if (ready) clearPendingJoin();
  }, [ready]);
  return result;
}

/**
 * The student-flow actions (POST /api/consent, /api/workshop/join, /api/team create / join /
 * leave / set_password). Each resolves with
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
  // DISABLED (docs/DISABLED-FEATURES.md): only JoinScreen calls it, and /join is unrouted (the
  // route answers 404 anyway).
  const joinWorkshop = useCallback(
    (joinCode: string) =>
      postFlow("/api/workshop/join", { joinCode }, getToken, acceptFlow.workshop),
    [getToken],
  );
  // The password is sent as typed; the server trims + NFC-normalises it (password-format.ts).
  const createTeam = useCallback(
    (name: string, password: string) =>
      postFlow("/api/team", teamBody.create(name, password), getToken, acceptFlow.team),
    [getToken],
  );
  const joinTeam = useCallback(
    (teamId: string, password: string) =>
      postFlow("/api/team", teamBody.join(teamId, password), getToken, acceptFlow.team),
    [getToken],
  );
  const leaveTeam = useCallback(
    () => postFlow("/api/team", teamBody.leave(), getToken, acceptFlow.team),
    [getToken],
  );
  const setRoomPassword = useCallback(
    (password: string) =>
      postFlow("/api/team", teamBody.setPassword(password), getToken, acceptFlow.team),
    [getToken],
  );

  return useMemo(
    () => ({ saveConsent, joinWorkshop, createTeam, joinTeam, leaveTeam, setRoomPassword }),
    [saveConsent, joinWorkshop, createTeam, joinTeam, leaveTeam, setRoomPassword],
  );
}
