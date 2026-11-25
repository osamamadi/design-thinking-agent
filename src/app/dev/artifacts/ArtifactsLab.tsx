"use client";

import { useMemo, useState } from "react";
import { he } from "@/i18n/he";
import type { LoadStatus, StageId, UseChatResult, UseStageActionsResult } from "@/lib/types";
import { ArtifactsBoard } from "@/components/artifacts/ArtifactsBoard";
import { useArtifactUpdates } from "@/components/artifacts/useArtifactUpdates";
import { TeamView } from "@/components/admin/TeamView";
import { ChatView } from "@/components/chat/ChatView";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { teamDetail } from "../admin/mocks";
import { Select, Toggle } from "../flow/FlowLab";
import { ME, MESSAGES, mockProject, mockTeam } from "../flow/mocks";
import { SCENARIOS, mockArtifacts, type Scenario } from "./mocks";

const VIEWS = ["panel", "chat", "admin"] as const;
type View = (typeof VIEWS)[number];
const STATES = ["ready", "loading", "error"] as const;

const STAGE_OF: Record<Scenario, StageId> = {
  empty: "empathy",
  persona: "define",
  define: "ideate-divergent",
  ideas: "ideate-convergent",
  ratings: "ideate-convergent",
  chosen: "prototype",
};

const UPDATED_AT = Date.UTC(2026, 10, 25, 7, 0);

/** The panel on fake data: every scenario, loading/error, long text, a 375px column and a fake update. */
export function ArtifactsLab() {
  const [view, setView] = useState<View>("panel");
  const [scenario, setScenario] = useState<Scenario>("ideas");
  const [state, setState] = useState<LoadStatus>("ready");
  const [long, setLong] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [bump, setBump] = useState(0);
  const d = he.dev;

  const artifacts = useMemo(() => mockArtifacts(scenario, long, bump), [scenario, long, bump]);

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <div className="relative z-30 flex min-h-16 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 text-sm">
        <strong className="text-ink">{d.artifactsTitle}</strong>
        <Select
          label={d.view}
          value={view}
          options={VIEWS}
          names={d.artifactsViews}
          onChange={setView}
        />
        <Select
          label={d.scenario}
          value={scenario}
          options={SCENARIOS}
          names={d.scenarios}
          onChange={setScenario}
        />
        <Select
          label={d.state}
          value={state}
          options={STATES}
          names={{ ready: d.readyState, loading: d.loadingState, error: d.errorState }}
          onChange={setState}
        />
        <Toggle label={d.longText} checked={long} onChange={setLong} />
        <Toggle label={d.narrow} checked={narrow} onChange={setNarrow} />
        <Button variant="secondary" onClick={() => setBump((b) => b + 1)}>
          {d.bump}
        </Button>
        <ThemeToggle className="ms-auto" />
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div
          className={cx("mx-auto h-full", narrow ? "max-w-[375px] border-x border-line" : "w-full")}
        >
          {view === "panel" ? (
            <PanelDemo state={state} artifacts={artifacts} />
          ) : view === "chat" ? (
            <ChatPanelDemo state={state} scenario={scenario} artifacts={artifacts} />
          ) : (
            <TeamView
              key={`${scenario}-${long}`}
              initialTab="work"
              status={state}
              error={null}
              data={
                state === "ready"
                  ? {
                      ...teamDetail(long, false),
                      project: { ...teamDetail(long, false).project, artifacts },
                    }
                  : null
              }
              refreshing={{ updatedAt: UPDATED_AT, refreshing: false, onRefresh: () => {} }}
              onRetry={() => setState("ready")}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function PanelDemo({
  state,
  artifacts,
}: {
  state: LoadStatus;
  artifacts: ReturnType<typeof mockArtifacts>;
}) {
  const { updated } = useArtifactUpdates(state === "ready" ? artifacts : null);
  return (
    <div className="flex justify-center p-4">
      <div className="w-full max-w-[20rem] rounded-lg border border-line bg-surface px-4 py-5">
        <ArtifactsBoard status={state} artifacts={artifacts} updated={updated} onRetry={() => {}} />
      </div>
    </div>
  );
}

const noop = async () => {};
const stageActions: UseStageActionsResult = {
  pending: false,
  error: null,
  confirmTransition: async () => true,
  dismissTransition: async () => true,
  goBack: async () => true,
  clearError: () => {},
};

function ChatPanelDemo({
  state,
  scenario,
  artifacts,
}: {
  state: LoadStatus;
  scenario: Scenario;
  artifacts: ReturnType<typeof mockArtifacts>;
}) {
  const team = useMemo(() => mockTeam(), []);
  const project = { ...mockProject(null), stage: STAGE_OF[scenario], artifacts };
  const chat: UseChatResult = {
    status: "ready",
    messages: MESSAGES,
    isStreaming: false,
    busy: false,
    answeringForOther: false,
    error: null,
    send: noop,
    stop: () => {},
    retry: noop,
    newBadges: [],
    dismissNewBadges: () => {},
  };
  return (
    <div className="flex h-full flex-col">
      <ChatView
        chat={chat}
        project={state === "loading" ? null : project}
        team={team}
        myUid={ME}
        headerLoading={state === "loading"}
        projectError={state === "error"}
        stageActions={stageActions}
      />
    </div>
  );
}
