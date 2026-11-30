"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { AdminErrorCode, AdminTeamDetail, LoadStatus } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { briefQualifies } from "@/components/brief/draft";
import { RealDataLabel } from "@/components/brief/RealDataLabel";
import { AdminPage, RefreshControl, StaleBanner, type RefreshControlProps } from "./AdminPage";
import { PasswordStatus, StageTag } from "./bits";
import { EventsTimeline } from "./EventsTimeline";
import { StageHistory } from "./StageHistory";
import { Tabs } from "./Tabs";
import { TeamWork } from "./TeamWork";
import { Transcript } from "./Transcript";

export type TeamTab = "conversation" | "stages" | "work" | "events";

export interface TeamViewProps {
  status: LoadStatus;
  error: AdminErrorCode | null;
  data: AdminTeamDetail | null;
  refreshing: RefreshControlProps;
  onRetry: () => void;
  /** Dev showcase: open on a given tab. */
  initialTab?: TeamTab;
}

/** Read-only look into one team: who they are, then conversation / stages / persona / events. */
export function TeamView({ status, error, data, refreshing, onRetry, initialTab }: TeamViewProps) {
  const [tab, setTab] = useState<TeamTab>(initialTab ?? "conversation");
  const team = data?.team;
  const back = team
    ? { href: `/admin/workshops/${team.workshopId}`, label: he.admin.backToWorkshop }
    : { href: "/admin", label: he.admin.allWorkshops };

  return (
    <AdminPage barTitle={team?.name ?? he.admin.title} back={back} width="md">
      {status === "loading" || (status === "ready" && !data) ? (
        <LoadingRegion label={he.common.loading} className="flex flex-col gap-6">
          <Skeleton className="h-10 w-64 max-w-full" />
          <Skeleton className="h-8 w-80 max-w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-40 rounded-lg" />
        </LoadingRegion>
      ) : status === "error" || !data || !team ? (
        <ErrorState title={he.admin.teamError} body={he.common.loadErrorHint} onRetry={onRetry} />
      ) : (
        <>
          <header className="flex flex-col gap-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-col gap-3">
                <h1
                  dir={textDir(team.name)}
                  className="text-3xl font-bold tracking-tight text-ink break-anywhere"
                >
                  {team.name}
                </h1>
                <StageTag stage={data.project.stage} />
              </div>
              <RefreshControl {...refreshing} />
            </div>
            <dl className="grid gap-4 sm:grid-cols-[auto_auto_minmax(0,1fr)] sm:gap-x-8">
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-faint">{he.admin.passwordLabel}</dt>
                <dd className="flex min-h-11 items-center">
                  <PasswordStatus set={team.passwordSet} />
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-faint">{he.brief.sourceLabel}</dt>
                <dd className="flex min-h-11 items-center">
                  <RealDataLabel based={briefQualifies(data.brief)} />
                </dd>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <dt className="text-xs text-faint">{he.admin.membersLabel}</dt>
                <dd>
                  <ul className="flex flex-wrap gap-x-4 gap-y-2">
                    {team.members.map((m) => (
                      <li key={m.uid} className="flex min-h-11 min-w-0 items-center gap-2">
                        <Avatar name={m.name} src={m.photoURL} seed={m.uid} size="sm" />
                        <bdi className="min-w-0 text-sm text-ink break-anywhere">{m.name}</bdi>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          </header>

          <StaleBanner error={error} />

          <Tabs
            label={he.admin.tabsLabel}
            active={tab}
            onChange={setTab}
            items={[
              {
                key: "conversation",
                label: he.admin.tabs.conversation,
                count: data.messages.length,
              },
              {
                key: "stages",
                label: he.admin.tabs.stages,
                count: data.project.stageHistory.length,
              },
              { key: "work", label: he.admin.tabs.work },
              { key: "events", label: he.admin.tabs.events, count: data.events.length },
            ]}
          >
            {tab === "conversation" && (
              <div className="flex flex-col gap-4">
                <p className="text-xs text-faint">
                  {he.admin.readOnlyTranscript}, {he.admin.messagesCount(data.messages.length)}
                </p>
                <Transcript messages={data.messages} members={team.members} />
              </div>
            )}
            {tab === "stages" && (
              <StageHistory history={data.project.stageHistory} current={data.project.stage} />
            )}
            {tab === "work" && <TeamWork artifacts={data.project.artifacts} brief={data.brief} />}
            {tab === "events" && <EventsTimeline events={data.events} members={team.members} />}
          </Tabs>
        </>
      )}
    </AdminPage>
  );
}
