"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/i18n/he";
import type { FlowErrorCode } from "@/lib/types";
import { useAuth, useFlowActions, useMyTeam, useRooms } from "@/lib/hooks";
import { CreateRoomForm } from "@/components/flow/CreateRoomForm";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { lockoutFrom, type Lockout } from "@/components/flow/Lockout";
import type { RoomJoinError } from "@/components/flow/RoomRow";
import { RoomsView } from "@/components/flow/RoomsView";
import { TeamCodeReveal } from "@/components/flow/TeamCodeReveal";
import { useFlowGate } from "@/components/flow/useFlowGate";

function teamError(code: FlowErrorCode): string {
  return code === "forbidden" || code === "unknown" ? he.team.errors.other : he.team.errors[code];
}

export function TeamScreen() {
  const [view, setView] = useState<"list" | "create">("list");
  // The room this browser just opened: keeps /team open to show its code.
  const [created, setCreated] = useState<{ name: string; code: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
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

  const join = async (teamId: string, code: string) => {
    setPendingId(teamId);
    setJoinError(null);
    setLockout(null);
    setNotice(null);
    const result = await joinTeam(teamId, code);
    // Joined: the gate sends the student on once the team arrives; keep the spinner until then.
    if (result.ok) return;
    setPendingId(null);
    if (result.code === "too_many_attempts") {
      setLockout(lockoutFrom(result.retryAfterSec));
    } else if (result.code === "not_found" || result.code === "workshop_closed") {
      setOpenId(null);
      setNotice(teamError(result.code));
      rooms.refresh();
    } else {
      setJoinError({ teamId, message: teamError(result.code) });
      if (result.code === "team_full") rooms.refresh();
    }
  };

  const create = async (name: string) => {
    setCreating(true);
    setCreateError(null);
    const result = await createTeam(name);
    if (result.ok) setCreated({ name, code: result.teamCode });
    else setCreateError(teamError(result.code));
    setCreating(false);
  };

  return (
    <FlowFrame screen="team" gate={gate} width={created || view === "create" ? "narrow" : "medium"}>
      {created ? (
        <TeamCodeReveal
          teamName={team?.name ?? created.name}
          code={created.code || team?.teamCode || null}
          onContinue={() => router.replace("/chat")}
        />
      ) : view === "create" ? (
        <CreateRoomForm
          pending={creating}
          error={createError}
          onEdit={() => setCreateError(null)}
          onBack={() => setView("list")}
          onSubmit={(name) => void create(name)}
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
          onJoin={(teamId, code) => void join(teamId, code)}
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
