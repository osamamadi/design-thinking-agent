"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { AdminTeamRow, AdminWorkshopDetail } from "@/lib/types";
import type { MemberActionsProps } from "@/components/admin/RoomMembers";

const WAIT_MS = 700;

/**
 * Dev-only stand-in for useAdminActions().moveMember / removeMember on the workshop mock: moves
 * change the local rows after a short wait. `busy` pins a pending state on the first member;
 * `failed` answers every request with team_full.
 */
export function useMockMembers(base: AdminWorkshopDetail, busy: boolean, failed: boolean) {
  const [teams, setTeams] = useState<AdminTeamRow[] | null>(null);
  const [pending, setPending] = useState<MemberActionsProps["pending"]>(null);
  const [error, setError] = useState<MemberActionsProps["error"]>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = teams ?? base.teams;
  const firstUid = rows.find((t) => t.members.length > 0)?.members[0]?.uid ?? "";

  const run = (
    uid: string,
    kind: "move" | "remove",
    apply: (r: AdminTeamRow[]) => AdminTeamRow[],
    done: string,
  ) => {
    setPending({ uid, kind });
    setError(null);
    setNotice(null);
    window.setTimeout(() => {
      setPending(null);
      if (failed) return setError({ uid, message: he.admin.errors.team_full });
      const next = apply(rows).map((t) => ({ ...t, memberNames: t.members.map((m) => m.name) }));
      const deleted = next.some((t) => t.members.length === 0 && t.messageCount === 0);
      setTeams(next.filter((t) => t.members.length > 0 || t.messageCount > 0));
      setNotice(deleted ? `${done} ${he.admin.roomDeleted}` : done);
    }, WAIT_MS);
  };
  const nameOf = (uid: string) =>
    rows.flatMap((t) => t.members).find((m) => m.uid === uid)?.name ?? "";
  const without = (r: AdminTeamRow[], uid: string) =>
    r.map((t) => ({ ...t, members: t.members.filter((m) => m.uid !== uid) }));

  const actions: MemberActionsProps = {
    pending: busy && firstUid ? { uid: firstUid, kind: "remove" } : pending,
    error,
    onReset: () => setError(null),
    onMove: (_from, uid, to) => {
      const member = { uid, name: nameOf(uid) };
      const target = rows.find((t) => t.teamId === to)?.name ?? "";
      run(
        uid,
        "move",
        (r) =>
          without(r, uid).map((t) =>
            t.teamId === to ? { ...t, members: [...t.members, member] } : t,
          ),
        he.admin.moved(member.name, target),
      );
    },
    onRemove: (_from, uid) =>
      run(uid, "remove", (r) => without(r, uid), he.admin.removed(nameOf(uid))),
  };

  /** Stand-in for resetRoomPassword: `failed` answers with an error, otherwise the room is "set". */
  const resetPassword = (teamId: string) =>
    new Promise<string | null>((resolve) =>
      window.setTimeout(() => {
        if (failed) return resolve(he.admin.errors.unknown);
        setTeams(rows.map((t) => (t.teamId === teamId ? { ...t, passwordSet: true } : t)));
        resolve(null);
      }, WAIT_MS),
    );

  return {
    data: { ...base, teams: rows },
    actions,
    notice,
    resetPassword,
    reset: () => setTeams(null),
  };
}
