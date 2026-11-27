"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { AdminTeamRow } from "@/lib/types";
import type { MemberActions } from "@/components/redesign/admin/MemberPanel";
import { ADMIN_TEAMS } from "../mocks";

const wait = () => new Promise((r) => setTimeout(r, 900));

/**
 * Mock of the admin room actions (no server): move / remove change the local list, reset password
 * marks the room "set". `fail` makes every action answer with the generic error instead.
 */
export function useMockRoomActions(fail: boolean) {
  const [teams, setTeams] = useState<AdminTeamRow[]>(ADMIN_TEAMS);
  const [pending, setPending] = useState<MemberActions["pending"]>(null);
  const [error, setError] = useState<MemberActions["error"]>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (uid: string, kind: "move" | "remove", apply: () => string) => {
    setPending({ uid, kind });
    setError(null);
    setNotice(null);
    await wait();
    setPending(null);
    if (fail) return setError({ uid, message: he.admin.errors.unknown });
    setNotice(apply());
  };

  const nameOf = (uid: string) =>
    teams.flatMap((t) => t.members).find((m) => m.uid === uid)?.name ?? "";

  const without = (list: AdminTeamRow[], teamId: string, uid: string) =>
    list.map((t) =>
      t.teamId === teamId
        ? {
            ...t,
            members: t.members.filter((m) => m.uid !== uid),
            memberNames: t.members.filter((m) => m.uid !== uid).map((m) => m.name),
          }
        : t,
    );

  const memberActions: MemberActions = {
    pending,
    error,
    onReset: () => setError(null),
    onMove: (teamId, uid, toTeamId) =>
      void run(uid, "move", () => {
        const who = nameOf(uid);
        const to = teams.find((t) => t.teamId === toTeamId);
        setTeams((list) =>
          without(list, teamId, uid).map((t) =>
            t.teamId === toTeamId
              ? {
                  ...t,
                  members: [...t.members, { uid, name: who }],
                  memberNames: [...t.memberNames, who],
                }
              : t,
          ),
        );
        return he.admin.moved(who, to?.name ?? "");
      }),
    onRemove: (teamId, uid) =>
      void run(uid, "remove", () => {
        const who = nameOf(uid);
        setTeams((list) => without(list, teamId, uid));
        return he.admin.removed(who);
      }),
  };

  const onResetPassword = async (teamId: string): Promise<string | null> => {
    await wait();
    if (fail) return he.admin.errors.unknown;
    setTeams((list) => list.map((t) => (t.teamId === teamId ? { ...t, passwordSet: true } : t)));
    return null;
  };

  return { teams, memberActions, onResetPassword, notice };
}
