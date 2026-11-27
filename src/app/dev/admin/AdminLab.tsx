"use client";

import { useMemo, useState } from "react";
import { he } from "@/i18n/he";
import type { AdminWorkshopSummary, ExportFile, LoadStatus, WorkshopStatus } from "@/lib/types";
import type { RefreshControlProps } from "@/components/admin/AdminPage";
import { TeamView, type TeamTab } from "@/components/admin/TeamView";
import { WorkshopView } from "@/components/admin/WorkshopView";
import { WorkshopsView } from "@/components/admin/WorkshopsView";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { NotFoundView } from "@/components/ui/NotFoundView";
import { Select, Toggle } from "../flow/FlowLab";
import { teamDetail, workshopDetail, workshops } from "./mocks";
import { useMockMembers } from "./useMockMembers";

const VIEWS = ["list", "workshop", "team", "denied"] as const;
type View = (typeof VIEWS)[number];
const STATES = ["ready", "loading", "error", "empty"] as const;
type State = (typeof STATES)[number];
const TABS = ["conversation", "stages", "work", "events"] as const;

// Fixed "updated at" (no clock read during render).
const UPDATED_AT = Date.UTC(2026, 10, 25, 7, 0);

/** The three admin views on fake data; actions change local state only. */
export function AdminLab() {
  const [view, setView] = useState<View>("list");
  const [state, setState] = useState<State>("ready");
  const [tab, setTab] = useState<TeamTab>("conversation");
  const [stale, setStale] = useState(false);
  const [long, setLong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [created, setCreated] = useState<AdminWorkshopSummary | null>(null);
  const [statuses, setStatuses] = useState<Record<string, WorkshopStatus>>({});
  const [closed, setClosed] = useState(false);

  const d = he.dev;
  const status: LoadStatus =
    state === "loading" ? "loading" : state === "error" ? "error" : "ready";
  const empty = state === "empty";
  const error = stale && status === "ready" ? "unknown" : null;
  const refreshing: RefreshControlProps = {
    updatedAt: UPDATED_AT,
    refreshing: busy,
    onRefresh: () => setBusy((b) => !b),
  };
  const list = useMemo(
    () => (empty ? [] : workshops(long).map((w) => ({ ...w, status: statuses[w.id] ?? w.status }))),
    [empty, long, statuses],
  );
  const pick = <T,>(v: T) => (status === "ready" ? v : null);
  const detail = useMemo(() => {
    const base = workshopDetail(long, empty);
    return closed ? { ...base, workshop: { ...base.workshop, status: "closed" as const } } : base;
  }, [long, empty, closed]);
  const members = useMockMembers(detail, busy, failed);

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <div className="relative z-50 flex min-h-16 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 text-sm">
        <strong className="text-ink">{d.adminTitle}</strong>
        <Select label={d.view} value={view} options={VIEWS} names={d.views} onChange={setView} />
        <Select
          label={d.state}
          value={state}
          options={STATES}
          names={{
            ready: d.readyState,
            loading: d.loadingState,
            error: d.errorState,
            empty: d.emptyState,
          }}
          onChange={setState}
        />
        {view === "team" && (
          <Select
            label={d.screen}
            value={tab}
            options={TABS}
            names={he.admin.tabs}
            onChange={setTab}
          />
        )}
        <Toggle label={d.staleBanner} checked={stale} onChange={setStale} />
        {view === "workshop" && (
          <Toggle label={d.closedWorkshop} checked={closed} onChange={setClosed} />
        )}
        <Toggle label={d.longNames} checked={long} onChange={setLong} />
        <Toggle label={d.busy} checked={busy} onChange={setBusy} />
        <Toggle label={d.serverError} checked={failed} onChange={setFailed} />
        <ThemeToggle className="ms-auto" />
      </div>

      <div className="relative min-h-0 flex-1">
        {view === "denied" ? (
          <NotFoundView />
        ) : view === "list" ? (
          <WorkshopsView
            error={error}
            refreshing={refreshing}
            create={{
              pending: busy,
              error: failed ? he.admin.errors.unknown : null,
              created,
              onCreate: (name) =>
                setCreated({ ...workshops(long)[0], id: "new", name, joinCode: "305861" }),
              onDone: () => setCreated(null),
            }}
            list={{
              status,
              workshops: list,
              pendingId: busy ? "w2" : null,
              rowError: failed ? { id: "w1", message: he.admin.statusError } : null,
              onSetStatus: (id, next) => setStatuses((s) => ({ ...s, [id]: next })),
              onRetry: () => setState("ready"),
            }}
          />
        ) : view === "workshop" ? (
          <WorkshopView
            status={status}
            error={error}
            data={pick(members.data)}
            refreshing={refreshing}
            onRetry={() => setState("ready")}
            memberActions={members.actions}
            onResetPassword={members.resetPassword}
            notice={members.notice}
            exports={{
              pending: busy ? ("events" satisfies ExportFile) : null,
              error: failed ? he.admin.exportError : null,
              onExport: () => {},
            }}
          />
        ) : (
          <TeamView
            key={tab}
            initialTab={tab}
            status={status}
            error={error}
            data={pick(teamDetail(long, empty))}
            refreshing={refreshing}
            onRetry={() => setState("ready")}
          />
        )}
      </div>
    </div>
  );
}
