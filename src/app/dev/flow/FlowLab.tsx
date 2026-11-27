"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { ChatErrorCode } from "@/lib/types";
import { ConsentCard } from "@/components/flow/ConsentCard";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { JoinLinkView } from "@/components/flow/JoinLinkView";
import { JoinWorkshopForm } from "@/components/flow/JoinWorkshopForm";
import { lockoutFrom, type Lockout } from "@/components/flow/Lockout";
import { RoomCreated } from "@/components/flow/RoomCreated";
import type { GateState } from "@/components/flow/useFlowGate";
import { NotFoundView } from "@/components/ui/NotFoundView";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { ChatDemo } from "./ChatDemo";
import { HomeDemo } from "./HomeDemo";
import type { MockRoomOptions } from "./room-actions";
import {
  CREATE_RESULTS,
  JOIN_RESULTS,
  ROOM_SCENARIOS,
  ROOM_VIEWS,
  RoomsDemo,
  type CreateResult,
  type JoinResult,
  type RoomScenario,
  type RoomView,
} from "./RoomsDemo";

const SCREENS = [
  "consent",
  "join",
  "team",
  "reveal",
  "chat",
  "home",
  "link-bad",
  "link-opening",
  "404",
] as const;
type Screen = (typeof SCREENS)[number];
const STATES = ["show", "pending", "error"] as const;
const CHAT_ERRORS: (ChatErrorCode | "none")[] = [
  "none",
  "daily_limit",
  "reply_in_progress",
  "forbidden",
  "network",
];

export function FlowLab() {
  const [screen, setScreen] = useState<Screen>("consent");
  const [gate, setGate] = useState<GateState>("show");
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState(false);
  const [longNames, setLongNames] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [chatError, setChatError] = useState<ChatErrorCode | "none">("none");
  const [rooms, setRooms] = useState<RoomScenario>("list");
  const [joinResult, setJoinResult] = useState<JoinResult>("wrong_password");
  const [roomView, setRoomView] = useState<RoomView>("choice");
  const [createResult, setCreateResult] = useState<CreateResult>("ok");
  const [lockout, setLockout] = useState<Lockout | null>(null);
  const [leaveFails, setLeaveFails] = useState(false);
  const [noPassword, setNoPassword] = useState(false);
  const [passwordFails, setPasswordFails] = useState(false);

  const d = he.dev;
  const labels: Record<Screen, string> = {
    consent: he.flow.steps.consent,
    join: he.flow.steps.workshop,
    team: he.flow.steps.team,
    reveal: he.team.createdTitle,
    chat: he.shell.project,
    home: he.shell.home,
    "link-bad": he.join.link.badTitle,
    "link-opening": he.join.link.opening,
    "404": he.notFound.code,
  };
  const chatMode = gate === "pending" ? "loading" : gate === "error" ? "error" : "ready";
  const room: MockRoomOptions = { passwordSet: !noPassword, passwordFails, leaveFails };

  return (
    <div className="min-h-dvh bg-paper">
      <div className="relative z-50 flex sm:sticky sm:top-0 min-h-16 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 text-sm">
        <strong className="text-ink">{d.flowTitle}</strong>
        <Select
          label={d.screen}
          value={screen}
          options={SCREENS}
          names={labels}
          onChange={setScreen}
        />
        <Select
          label={d.state}
          value={gate}
          options={STATES}
          names={{ show: d.readyState, pending: d.loadingState, error: d.errorState }}
          onChange={setGate}
        />
        <Toggle label={d.busy} checked={busy} onChange={setBusy} />
        <Toggle label={d.serverError} checked={serverError} onChange={setServerError} />
        <Toggle label={d.longNames} checked={longNames} onChange={setLongNames} />
        {screen === "join" && (
          <Toggle
            label={d.lockout}
            checked={lockout !== null}
            onChange={(on) => setLockout(on ? lockoutFrom(75) : null)}
          />
        )}
        {screen === "team" && (
          <>
            <Select
              label={d.roomView}
              value={roomView}
              options={ROOM_VIEWS}
              names={d.roomViews}
              onChange={setRoomView}
            />
            <Select
              label={d.createResult}
              value={createResult}
              options={CREATE_RESULTS}
              names={d.createResults}
              onChange={setCreateResult}
            />
            <Select
              label={d.roomsScenario}
              value={rooms}
              options={ROOM_SCENARIOS}
              names={d.roomsScenarios}
              onChange={setRooms}
            />
            <Select
              label={d.joinResult}
              value={joinResult}
              options={JOIN_RESULTS}
              names={d.joinResults}
              onChange={setJoinResult}
            />
          </>
        )}
        {(screen === "chat" || screen === "home") && (
          <>
            <Toggle label={d.noPassword} checked={noPassword} onChange={setNoPassword} />
            <Toggle label={d.passwordFails} checked={passwordFails} onChange={setPasswordFails} />
            <Toggle label={d.leaveFails} checked={leaveFails} onChange={setLeaveFails} />
          </>
        )}
        {screen === "chat" && (
          <>
            <Toggle label={d.answering} checked={answering} onChange={setAnswering} />
            <Select
              label={d.sendError}
              value={chatError}
              options={CHAT_ERRORS}
              names={Object.fromEntries(
                CHAT_ERRORS.map((c) => [c, c === "none" ? d.personaNone : c]),
              )}
              onChange={setChatError}
            />
          </>
        )}
        <ThemeToggle className="ms-auto" />
      </div>

      {screen === "chat" ? (
        <ChatDemo
          mode={chatMode}
          answering={answering}
          error={chatError === "none" ? null : chatError}
          longNames={longNames}
          room={room}
        />
      ) : screen === "home" ? (
        <HomeDemo status={chatMode} longNames={longNames} room={room} />
      ) : screen === "link-bad" || screen === "link-opening" ? (
        <JoinLinkView state={screen === "link-bad" ? "bad" : "opening"} />
      ) : screen === "404" ? (
        <NotFoundView />
      ) : (
        <FlowFrame
          screen={screen === "consent" ? "consent" : screen === "join" ? "workshop" : "team"}
          gate={gate}
          width={
            screen === "consent" || (screen === "team" && roomView !== "create")
              ? "medium"
              : "narrow"
          }
          onRetry={() => setGate("show")}
        >
          {screen === "consent" && (
            <ConsentCard
              saving={busy ? "agree" : null}
              error={serverError ? he.consent.saveError : null}
              onChoose={() => setBusy(true)}
            />
          )}
          {screen === "join" && (
            <JoinWorkshopForm
              pending={busy}
              error={serverError ? he.join.errors.not_found : null}
              lockout={lockout}
              onSubmit={() => setBusy(true)}
            />
          )}
          {screen === "team" && (
            <RoomsDemo
              view={roomView}
              onViewChange={setRoomView}
              scenario={rooms}
              result={joinResult}
              createResult={createResult}
              longNames={longNames}
              busy={busy}
            />
          )}
          {screen === "reveal" && (
            <RoomCreated
              teamName={longNames ? "הצוות של מחלקת הנדסת תעשייה וניהול (Design Squad)" : "הנווטים"}
              password={longNames ? "הסיסמה הסודית של הנווטים 2026 with Coffee" : "ים-כחול7"}
              onContinue={() => {}}
            />
          )}
        </FlowFrame>
      )}
    </div>
  );
}

export function Select<T extends string>(props: {
  label: string;
  value: T;
  options: readonly T[];
  names: Record<string, string>;
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-muted">
      {props.label}
      <select
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
        className="min-h-11 rounded-sm border border-line bg-paper px-2 text-ink"
      >
        {props.options.map((o) => (
          <option key={o} value={o}>
            {props.names[o]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Toggle(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-muted">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
        className="size-5 accent-[var(--c-primary)]"
      />
      {props.label}
    </label>
  );
}
