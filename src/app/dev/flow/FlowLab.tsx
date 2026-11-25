"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { ChatErrorCode } from "@/lib/types";
import { ConsentCard } from "@/components/flow/ConsentCard";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { JoinWorkshopForm } from "@/components/flow/JoinWorkshopForm";
import { TeamChooser } from "@/components/flow/TeamChooser";
import { TeamCodeReveal } from "@/components/flow/TeamCodeReveal";
import type { GateState } from "@/components/flow/useFlowGate";
import { NotFoundView } from "@/components/ui/NotFoundView";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { ChatDemo } from "./ChatDemo";
import { HomeDemo } from "./HomeDemo";

const SCREENS = ["consent", "join", "team", "reveal", "chat", "home", "404"] as const;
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

  const d = he.dev;
  const labels: Record<Screen, string> = {
    consent: he.flow.steps.consent,
    join: he.flow.steps.workshop,
    team: he.flow.steps.team,
    reveal: he.team.createdTitle,
    chat: he.shell.project,
    home: he.shell.home,
    "404": he.notFound.code,
  };
  const chatMode = gate === "pending" ? "loading" : gate === "error" ? "error" : "ready";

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
        <Toggle label={d.answering} checked={answering} onChange={setAnswering} />
        <Select
          label={d.sendError}
          value={chatError}
          options={CHAT_ERRORS}
          names={Object.fromEntries(CHAT_ERRORS.map((c) => [c, c === "none" ? d.personaNone : c]))}
          onChange={setChatError}
        />
        <ThemeToggle className="ms-auto" />
      </div>

      {screen === "chat" ? (
        <ChatDemo
          mode={chatMode}
          answering={answering}
          error={chatError === "none" ? null : chatError}
          longNames={longNames}
        />
      ) : screen === "home" ? (
        <HomeDemo status={chatMode} longNames={longNames} />
      ) : screen === "404" ? (
        <NotFoundView />
      ) : (
        <FlowFrame
          screen={screen === "consent" ? "consent" : screen === "join" ? "workshop" : "team"}
          gate={gate}
          width={screen === "consent" ? "medium" : screen === "team" ? "wide" : "narrow"}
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
              onSubmit={() => setBusy(true)}
            />
          )}
          {screen === "team" && (
            <TeamChooser
              workshopName={longNames ? "Design Thinking, סמסטר א׳ 2026, קבוצה 3" : "סדנת חדשנות"}
              pending={busy ? "create" : null}
              createError={serverError ? he.team.errors.already_in_team : null}
              joinError={serverError ? he.team.errors.team_full : null}
              onCreate={() => setBusy(true)}
              onJoin={() => setBusy(true)}
            />
          )}
          {screen === "reveal" && (
            <TeamCodeReveal
              teamName={longNames ? "הצוות של מחלקת הנדסת תעשייה וניהול (Design Squad)" : "הנווטים"}
              code={busy ? null : "K7QPM"}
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
