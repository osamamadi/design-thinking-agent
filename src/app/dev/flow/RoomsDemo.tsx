"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { CreateRoomForm, type CreateRoomErrorField } from "@/components/flow/CreateRoomForm";
import { lockoutFrom, type Lockout } from "@/components/flow/Lockout";
import { RoomChoice } from "@/components/flow/RoomChoice";
import { RoomCreated } from "@/components/flow/RoomCreated";
import type { RoomJoinError } from "@/components/flow/RoomRow";
import { RoomsView } from "@/components/flow/RoomsView";
import { mockRooms } from "./mocks";

export const ROOM_VIEWS = ["choice", "join", "create"] as const;
export type RoomView = (typeof ROOM_VIEWS)[number];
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
/** What the fake server answers to "open the room". Anything but "ok" shows at once. */
export const CREATE_RESULTS = ["ok", "name_taken", "invalid_password", "workshop_closed"] as const;
export type CreateResult = (typeof CREATE_RESULTS)[number];

const WAIT_MS = 600;
/** Answers that change the list itself (as in TeamScreen): close, notice at the top. */
const LIST_CHANGES: JoinResult[] = ["not_found", "workshop_closed", "room_not_open", "team_full"];
const CREATE_ERRORS: Record<Exclude<CreateResult, "ok">, [string, CreateRoomErrorField]> = {
  name_taken: [he.team.nameTaken, "name"],
  invalid_password: [he.team.errors.invalid_password, "password"],
  workshop_closed: [he.team.errors.workshop_closed, "form"],
};

export interface RoomsDemoProps {
  view: RoomView;
  onViewChange: (view: RoomView) => void;
  scenario: RoomScenario;
  /** What the fake server answers to a password ("none" = success: the spinner stays). */
  result: JoinResult;
  createResult: CreateResult;
  longNames: boolean;
  busy: boolean;
}

/** The /team rooms screen on fake data; the answers mirror TeamScreen's handling. */
export function RoomsDemo(props: RoomsDemoProps) {
  const { view, onViewChange, scenario, result, longNames } = props;
  const [openId, setOpenId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<RoomJoinError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lockout, setLockout] = useState<Lockout | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [returned, setReturned] = useState(false);
  // The fake "open room" answer: the password typed, held in state only (as on the real screen).
  const [created, setCreated] = useState<{ name: string; password: string } | null>(null);
  // A failing create result shows its error at once; editing a field clears it (as on the real screen).
  const [createCleared, setCreateCleared] = useState(false);
  const [seenCreate, setSeenCreate] = useState(props.createResult);
  if (seenCreate !== props.createResult) {
    setSeenCreate(props.createResult);
    setCreateCleared(false);
  }
  const workshopName = longNames ? "Design Thinking, סמסטר א׳ 2026, קבוצה 3" : "סדנת חדשנות";

  if (created) {
    return (
      <RoomCreated
        teamName={created.name}
        password={created.password}
        onContinue={() => {
          setCreated(null);
          onViewChange("choice");
        }}
      />
    );
  }

  if (view === "choice") {
    return (
      <RoomChoice
        workshopName={workshopName}
        onCreate={() => onViewChange("create")}
        onJoin={() => onViewChange("join")}
        focusTitle={returned}
      />
    );
  }

  if (view === "create") {
    const failure = props.createResult === "ok" || createCleared ? null : props.createResult;
    const [message, field] = failure ? CREATE_ERRORS[failure] : [null, undefined];
    return (
      <CreateRoomForm
        // A new answer remounts the form, so the prefilled name below applies.
        key={props.createResult}
        pending={props.busy}
        error={message}
        errorField={field}
        defaultName={
          props.createResult === "name_taken"
            ? longNames
              ? mockRooms(true)[0]?.name
              : "הנווטים"
            : ""
        }
        onEdit={() => setCreateCleared(true)}
        onBack={() => {
          setReturned(true);
          onViewChange("choice");
        }}
        onSubmit={(name, password) => {
          if (failure) return setCreateCleared(false);
          setCreated({ name, password: password.trim() });
        }}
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
      workshopName={workshopName}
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
      onNewRoom={() => onViewChange("create")}
      onBack={() => {
        setOpenId(null);
        setNotice(null);
        setJoinError(null);
        setPendingId(null);
        setReturned(true);
        onViewChange("choice");
      }}
    />
  );
}
