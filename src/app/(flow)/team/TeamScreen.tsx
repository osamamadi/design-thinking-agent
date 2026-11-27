"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/i18n/he";
import type { FlowErrorCode } from "@/lib/types";
import { useAuth, useFlowActions, useMyTeam, useRooms } from "@/lib/hooks";
import { CreateRoomForm } from "@/components/flow/CreateRoomForm";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { lockoutFrom, type Lockout } from "@/components/flow/Lockout";
import { RoomCreated } from "@/components/flow/RoomCreated";
import type { RoomJoinError } from "@/components/flow/RoomRow";
import { RoomsView } from "@/components/flow/RoomsView";
import { useFlowGate } from "@/components/flow/useFlowGate";
import { teamErrorText as teamError } from "@/components/team/team-errors";

/** Answers that change the list itself: close the entry, say it at the top, refresh. */
const LIST_CHANGES: FlowErrorCode[] = [
  "not_found",
  "workshop_closed",
  "room_not_open",
  "team_full",
];

export function TeamScreen() {
  const [view, setView] = useState<"list" | "create">("list");
  // The room this browser just opened, with the password the student typed (state only, never
  // stored): keeps /team open on the "share the password" confirmation.
  const [created, setCreated] = useState<{ name: string; password: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<{ message: string; password: boolean } | null>(
    null,
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<RoomJoinError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lockout, setLockout] = useState<Lockout | null>(null);
  // Hold from the moment "open room" is pressed: the team listener can beat the POST response.
  const gate = useFlowGate("team", created !== null || creating);
  const { user } = useAuth();
  const { team } = useMyTeam();
  const { createTeam, joinTeam } = useFlowActions();
  const router = useRouter();
  // Poll only while the list is on screen and the student has no room (Firestore read budget).
  const rooms = useRooms({
    enabled: gate === "show" && view === "list" && !created && !creating && !team,
  });

  // The open room vanished from a refreshed list (auto-deleted): close it and say so.
  const gone =
    openId !== null && rooms.status === "ready" && !rooms.rooms.some((r) => r.id === openId);

  const join = async (teamId: string, password: string) => {
    setPendingId(teamId);
    setJoinError(null);
    setLockout(null);
    setNotice(null);
    const result = await joinTeam(teamId, password);
    // Joined: the gate sends the student on once the team arrives; keep the spinner until then.
    if (result.ok) return;
    setPendingId(null);
    if (result.code === "too_many_attempts") {
      setLockout(lockoutFrom(result.retryAfterSec));
    } else if (LIST_CHANGES.includes(result.code)) {
      setOpenId(null);
      setNotice(teamError(result.code));
      rooms.refresh();
    } else {
      setJoinError({ teamId, message: teamError(result.code) });
    }
  };

  const create = async (name: string, password: string) => {
    setCreating(true);
    setCreateError(null);
    const result = await createTeam(name, password);
    if (result.ok) setCreated({ name, password: password.trim() });
    else
      setCreateError({
        message: teamError(result.code),
        password: result.code === "invalid_password",
      });
    setCreating(false);
  };

  return (
    <FlowFrame screen="team" gate={gate} width={created || view === "create" ? "narrow" : "medium"}>
      {created ? (
        <RoomCreated
          teamName={team?.name ?? created.name}
          password={created.password}
          onContinue={() => router.replace("/chat")}
        />
      ) : view === "create" ? (
        <CreateRoomForm
          pending={creating}
          error={createError?.message ?? null}
          errorOnPassword={createError?.password}
          onEdit={() => setCreateError(null)}
          onBack={() => setView("list")}
          onSubmit={(name, password) => void create(name, password)}
        />
      ) : (
        <RoomsView
          workshopName={user?.activeWorkshop?.name ?? ""}
          status={rooms.status}
          rooms={rooms.rooms}
          stale={rooms.status === "ready" && rooms.error !== null}
          onRefresh={rooms.refresh}
          openId={gone ? null : openId}
          onOpen={(id) => {
            setOpenId(id);
            setJoinError(null);
            setNotice(null);
          }}
          pendingId={pendingId}
          joinError={joinError}
          onJoin={(teamId, password) => void join(teamId, password)}
          lockout={lockout}
          onEdit={() => setJoinError(null)}
          notice={notice ?? (gone ? he.team.errors.not_found : null)}
          onNewRoom={() => {
            setNotice(null);
            setView("create");
          }}
        />
      )}
    </FlowFrame>
  );
}
