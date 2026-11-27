"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { CreateRoomForm } from "@/components/flow/CreateRoomForm";
import { lockoutFrom, type Lockout } from "@/components/flow/Lockout";
import { RoomCreated } from "@/components/flow/RoomCreated";
import type { RoomJoinError } from "@/components/flow/RoomRow";
import { RoomsView } from "@/components/flow/RoomsView";
import { mockRooms } from "./mocks";

export const ROOM_SCENARIOS = ["list", "empty", "loading", "error", "stale"] as const;
export type RoomScenario = (typeof ROOM_SCENARIOS)[number];
export const JOIN_RESULTS = [
  "none",
  "wrong_password",
  "team_full",
  "room_not_open",
  "too_many_attempts",
  "not_found",
  "workshop_closed",
] as const;
export type JoinResult = (typeof JOIN_RESULTS)[number];

const WAIT_MS = 600;
/** Answers that change the list itself (as in TeamScreen): close, notice at the top. */
const LIST_CHANGES: JoinResult[] = ["not_found", "workshop_closed", "room_not_open", "team_full"];

export interface RoomsDemoProps {
  scenario: RoomScenario;
  /** What the fake server answers to a password ("none" = success: the spinner stays). */
  result: JoinResult;
  longNames: boolean;
  /** Show the "new room" form instead of the list. */
  create: boolean;
  onCreateChange: (create: boolean) => void;
  busy: boolean;
  serverError: boolean;
}

/** The /team rooms screen on fake data; the answers mirror TeamScreen's handling. */
export function RoomsDemo(props: RoomsDemoProps) {
  const { scenario, result, longNames } = props;
  const [openId, setOpenId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<RoomJoinError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lockout, setLockout] = useState<Lockout | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  // The fake "open room" answer: the password typed, held in state only (as on the real screen).
  const [created, setCreated] = useState<{ name: string; password: string } | null>(null);

  if (created) {
    return (
      <RoomCreated
        teamName={created.name}
        password={created.password}
        onContinue={() => {
          setCreated(null);
          props.onCreateChange(false);
        }}
      />
    );
  }

  if (props.create) {
    return (
      <CreateRoomForm
        pending={props.busy}
        error={props.serverError ? he.team.errors.workshop_closed : null}
        onBack={() => props.onCreateChange(false)}
        onSubmit={(name, password) => setCreated({ name, password: password.trim() })}
      />
    );
  }

  const rooms =
    scenario === "empty" ? [] : mockRooms(longNames).filter((r) => !gone.includes(r.id));
  const join = (teamId: string) => {
    setPendingId(teamId);
    setJoinError(null);
    setNotice(null);
    setLockout(null);
    if (result === "none") return; // a real join leaves the screen
    window.setTimeout(() => {
      setPendingId(null);
      if (result === "too_many_attempts") return setLockout(lockoutFrom(75));
      if (LIST_CHANGES.includes(result)) {
        setOpenId(null);
        setNotice(he.team.errors[result as Exclude<JoinResult, "none">]);
        if (result === "not_found") setGone((g) => [...g, teamId]);
        return;
      }
      setJoinError({ teamId, message: he.team.errors.wrong_password });
    }, WAIT_MS);
  };

  return (
    <RoomsView
      workshopName={longNames ? "Design Thinking, סמסטר א׳ 2026, קבוצה 3" : "סדנת חדשנות"}
      status={scenario === "loading" ? "loading" : scenario === "error" ? "error" : "ready"}
      rooms={rooms}
      stale={scenario === "stale"}
      onRefresh={() => setGone([])}
      openId={openId}
      onOpen={(id) => {
        setOpenId(id);
        setJoinError(null);
        setNotice(null);
      }}
      pendingId={pendingId}
      joinError={joinError}
      lockout={lockout}
      onJoin={(teamId) => join(teamId)}
      onEdit={() => setJoinError(null)}
      notice={notice}
      onNewRoom={() => props.onCreateChange(true)}
    />
  );
}
