"use client";

import { he } from "@/i18n/he";
import type { AdminErrorCode, AdminWorkshopDetail, LoadStatus } from "@/lib/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { longDate } from "@/components/shell/dates";
import { AdminPage, RefreshControl, StaleBanner, type RefreshControlProps } from "./AdminPage";
import { CodeWithCopy, StatusBadge } from "./bits";
import { ExportPanel, type ExportPanelProps } from "./ExportPanel";
import { TeamsTable } from "./TeamsTable";

export interface WorkshopViewProps {
  status: LoadStatus;
  /** Set with status "ready" = a failed background refresh (banner, old data stays). */
  error: AdminErrorCode | null;
  data: AdminWorkshopDetail | null;
  refreshing: RefreshControlProps;
  /** null for staff: no export controls at all. */
  exports: ExportPanelProps | null;
  onRetry: () => void;
}

/** One workshop: who is where, how much they talk to the companion, and the research export. */
export function WorkshopView({
  status,
  error,
  data,
  refreshing,
  exports,
  onRetry,
}: WorkshopViewProps) {
  const w = data?.workshop;
  return (
    <AdminPage
      barTitle={w?.name ?? he.admin.title}
      back={{ href: "/admin", label: he.admin.allWorkshops }}
    >
      {status === "loading" || (status === "ready" && !data) ? (
        <LoadingRegion label={he.common.loading} className="flex flex-col gap-6">
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-64 rounded-lg" />
        </LoadingRegion>
      ) : status === "error" || !w || !data ? (
        <ErrorState
          title={he.admin.workshopError}
          body={he.common.loadErrorHint}
          onRetry={onRetry}
        />
      ) : (
        <>
          <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1
                  dir={textDir(w.name)}
                  className="min-w-0 text-3xl font-bold tracking-tight text-ink break-anywhere"
                >
                  {w.name}
                </h1>
                <StatusBadge status={w.status} />
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
                <span className="flex items-center gap-3">
                  {he.admin.joinCode}
                  <CodeWithCopy code={w.joinCode} />
                </span>
                <span>{he.admin.createdOn(longDate(w.createdAt))}</span>
              </div>
            </div>
            <RefreshControl {...refreshing} />
          </header>

          <StaleBanner error={error} />

          <section aria-labelledby="teams-title" className="flex flex-col gap-3">
            <h2
              id="teams-title"
              className="flex items-baseline gap-2 text-xl font-semibold text-ink"
            >
              {he.admin.teamsTitle}
              <span className="text-sm font-normal text-faint">
                {he.admin.teamCount(data.teams.length)}
              </span>
            </h2>
            {data.teams.length === 0 ? (
              <EmptyState
                title={he.admin.noTeamsTitle}
                body={w.status === "open" ? he.admin.noTeamsOpen : he.admin.noTeamsClosed}
                className="rounded-lg border-2 border-dashed border-line"
              />
            ) : (
              <TeamsTable teams={data.teams} />
            )}
          </section>

          {exports && <ExportPanel {...exports} />}
        </>
      )}
    </AdminPage>
  );
}
