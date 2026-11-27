"use client";

import { useState, useSyncExternalStore } from "react";
import { he } from "@/i18n/he";
import { ago } from "@/components/admin/time";
import { FolderTabs } from "@/components/redesign/admin/FolderTabs";
import { JoinSlab } from "@/components/redesign/admin/JoinSlab";
import { TeamList } from "@/components/redesign/admin/TeamList";
import { BackLink, ExportList, WorkshopHead } from "@/components/redesign/admin/WorkshopHead";
import { BrandBar, Wall } from "@/components/redesign/Frame";
import { RdEmpty, RdError, RdLoading } from "@/components/redesign/States";
import { DevBar, stateChoice, type ViewState } from "../DevBar";
import { JOIN_CODE, MOCK_NOW, WORKSHOP_CREATED, WORKSHOP_NAME } from "../mocks";
import { dev } from "../strings";
import { useMockRoomActions } from "./useMockRoomActions";

type Tab = "teams" | "join" | "export";

const noSubscribe = () => () => {};
/** Relative times only after hydration: Node and the browser word Intl.RelativeTimeFormat differently. */
const useClientNow = () =>
  useSyncExternalStore(
    noSubscribe,
    () => MOCK_NOW,
    () => 0,
  );

/**
 * /dev/redesign/admin: the workshop's name as the title, then three folder tabs so only ONE big
 * thing is on screen at a time: the teams, the projector panel, the research export.
 */
export function AdminMock() {
  const [state, setState] = useState<ViewState>("default");
  const [tab, setTab] = useState<Tab>("teams");
  const now = useClientNow();
  const [outcome, setOutcome] = useState<"ok" | "fail">("ok");
  const mock = useMockRoomActions(outcome === "fail");
  const teams = state === "empty" ? [] : mock.teams;
  const labels: Record<Tab, string> = {
    teams: he.admin.teamsTitle,
    join: he.admin.joinPanel.title,
    export: he.admin.exportTitle,
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <DevBar
        state={stateChoice(state, setState)}
        extra={{
          label: dev.adminTab,
          value: tab,
          onChange: setTab,
          options: (Object.keys(labels) as Tab[]).map((k) => ({ key: k, label: labels[k] })),
        }}
        extra2={{
          label: dev.outcome,
          value: outcome,
          onChange: setOutcome,
          options: [
            { key: "ok", label: dev.outcomes.ok },
            { key: "fail", label: dev.outcomes.fail },
          ],
        }}
      />
      <main className="relative flex-1 overflow-hidden">
        <Wall />
        <BrandBar>
          <span className="truncate text-base font-semibold text-ink">{he.admin.title}</span>
        </BrandBar>
        <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-16 pt-2 sm:px-6">
          <BackLink />
          {state === "loading" ? (
            <RdLoading rows={4} />
          ) : state === "error" ? (
            <div className="rounded-xl border border-line bg-surface p-6 shadow-3">
              <RdError title={he.admin.workshopError} onRetry={() => setState("default")} />
            </div>
          ) : (
            <>
              <WorkshopHead
                name={WORKSHOP_NAME}
                open
                createdAt={WORKSHOP_CREATED}
                updated={now ? he.admin.updated(ago(MOCK_NOW - 20_000, now)) : ""}
              />
              <FolderTabs
                label={he.redesign.admin.tabsLabel}
                items={[
                  { key: "teams", label: labels.teams, count: teams.length },
                  { key: "join", label: labels.join },
                  { key: "export", label: labels.export },
                ]}
                active={tab}
                onChange={setTab}
              >
                {tab === "teams" ? (
                  teams.length === 0 ? (
                    <RdEmpty
                      title={he.admin.noTeamsTitle}
                      body={he.admin.noTeamsOpen}
                      className="px-6 py-12"
                    />
                  ) : (
                    <>
                      <p
                        role="status"
                        className={
                          mock.notice
                            ? "border-b border-line px-6 py-3 text-base font-medium text-stage-converge-ink"
                            : "sr-only"
                        }
                      >
                        {mock.notice}
                      </p>
                      <TeamList
                        teams={teams}
                        now={now}
                        controls={{
                          memberActions: mock.memberActions,
                          onResetPassword: mock.onResetPassword,
                        }}
                      />
                    </>
                  )
                ) : tab === "join" ? (
                  <JoinSlab
                    workshopName={WORKSHOP_NAME}
                    joinCode={JOIN_CODE}
                    url={`https://design-thinking-agent.vercel.app/join/${JOIN_CODE}`}
                  />
                ) : (
                  <ExportList />
                )}
              </FolderTabs>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
