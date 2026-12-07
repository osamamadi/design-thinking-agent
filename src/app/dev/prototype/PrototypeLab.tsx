"use client";

import { useMemo, useState } from "react";
import { he } from "@/i18n/he";
import { pt } from "@/i18n/prototype.he";
import type {
  Artifacts,
  LoadStatus,
  UseChatResult,
  UseStageActionsResult,
  UseWireframeActionsResult,
  WireframeErrorCode,
  WireframeSaveResult,
} from "@/lib/types";
import { ArtifactsBoard } from "@/components/artifacts/ArtifactsBoard";
import { latestWireframe } from "@/components/artifacts/logic";
import { TeamView } from "@/components/admin/TeamView";
import { ChatView } from "@/components/chat/ChatView";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { cx } from "@/components/ui/cx";
import { teamDetail } from "../admin/mocks";
import { Select, Toggle } from "../flow/FlowLab";
import { ME, MESSAGES, mockProject, mockTeam } from "../flow/mocks";
import { PROTO_SCENARIOS, protoArtifacts, type ProtoScenario } from "./mocks";

const VIEWS = ["panel", "chat", "admin"] as const;
const STATES = ["ready", "loading", "error"] as const;
const RESULTS = ["ok", "conflict", "invalid_spec", "limit", "workshop_closed", "unknown"] as const;
type Result = (typeof RESULTS)[number];
const SAVED_AT = Date.UTC(2026, 11, 4, 15, 0);

/** Prototype and Test on fake data: every scenario, the editor dialog with each save outcome. */
export function PrototypeLab() {
  const [view, setView] = useState<(typeof VIEWS)[number]>("chat");
  const [scenario, setScenario] = useState<ProtoScenario>("everything");
  const [state, setState] = useState<LoadStatus>("ready");
  const [long, setLong] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [result, setResult] = useState<Result>("ok");
  // Versions the fake save added, per scenario (the board shows them like the listener would).
  const [added, setAdded] = useState<Artifacts["wireframes"] | null>(null);
  const d = he.dev;

  const artifacts = useMemo(() => {
    const a = protoArtifacts(scenario, long);
    return added && a.wireframes ? { ...a, wireframes: added } : a;
  }, [scenario, long, added]);

  const pick = (s: ProtoScenario) => {
    setScenario(s);
    setAdded(null);
  };

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <div className="relative z-30 flex min-h-16 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 text-sm">
        <strong className="text-ink">{pt.dev.title}</strong>
        <Select label={d.view} value={view} options={VIEWS} names={d.artifactsViews} onChange={setView} />
        <Select label={d.scenario} value={scenario} options={PROTO_SCENARIOS} names={pt.dev.scenarios} onChange={pick} />
        <Select
          label={d.state}
          value={state}
          options={STATES}
          names={{ ready: d.readyState, loading: d.loadingState, error: d.errorState }}
          onChange={setState}
        />
        <Select label={pt.dev.saveResult} value={result} options={RESULTS} names={pt.dev.saveResults} onChange={setResult} />
        <Toggle label={d.longText} checked={long} onChange={setLong} />
        <Toggle label={d.narrow} checked={narrow} onChange={setNarrow} />
        <ThemeToggle className="ms-auto" />
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className={cx("mx-auto h-full", narrow ? "max-w-[375px] border-x border-line" : "w-full")}>
          {view === "panel" ? (
            <div className="flex justify-center p-4">
              <div className="w-full max-w-[20rem] rounded-lg border border-line bg-surface px-4 py-5">
                <ArtifactsBoard status={state} artifacts={artifacts} onRetry={() => setState("ready")} />
              </div>
            </div>
          ) : view === "chat" ? (
            <ChatDemo state={state} artifacts={artifacts} result={result} onAdded={setAdded} />
          ) : (
            <TeamView
              key={`${scenario}-${long}`}
              initialTab="work"
              status={state}
              error={null}
              data={
                state === "ready"
                  ? { ...teamDetail(long, false), project: { ...teamDetail(long, false).project, stage: "test", artifacts } }
                  : null
              }
              refreshing={{ updatedAt: SAVED_AT, refreshing: false, onRefresh: () => {} }}
              onRetry={() => setState("ready")}
            />
          )}
        </div>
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

function ChatDemo({
  state,
  artifacts,
  result,
  onAdded,
}: {
  state: LoadStatus;
  artifacts: Artifacts;
  result: Result;
  onAdded: (w: Artifacts["wireframes"]) => void;
}) {
  const team = useMemo(() => mockTeam(), []);
  const [saving, setSaving] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  const project ={ ...mockProject(null), stage: "test" as const, artifacts };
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

  // A fake POST /api/wireframe: "ok" adds the version; "conflict" first adds a companion version
  // (same shape, new text) and answers with it as `latest`.
  const wireframeActions: UseWireframeActionsResult = {
    saving,
    saveWireframe: async (baseId, spec): Promise<WireframeSaveResult> => {
      setSaving(true);
      await new Promise((r) => window.setTimeout(r, 700));
      setSaving(false);
      const list = artifacts.wireframes;
      const latest = latestWireframe(list?.items);
      if (!list || !latest) return { ok: false, code: "not_allowed" };
      const next = (author: "team" | "companion", s = spec) => ({
        id: `w${latest.number + 1}`,
        number: latest.number + 1,
        spec: s,
        author,
        authorName: author === "team" ? "דנה" : undefined,
        changeNote: author === "team" ? "עריכה של הצוות" : "המלווה שינה את הכותרת",
        createdAt: SAVED_AT + latest.number * 60_000,
      });
      // One conflict per scenario: the retry on top of the newer version succeeds.
      if (result === "ok" || (result === "conflict" && conflicted)) {
        const v = next("team");
        onAdded({ ...list, items: [...list.items, v], version: list.version + 1 });
        return { ok: true, wireframe: v };
      }
      if (result === "conflict") {
        void baseId;
        setConflicted(true);
        const v = next("companion", { ...latest.spec, title: `${latest.spec.title} (2)` });
        onAdded({ ...list, items: [...list.items, v], version: list.version + 1 });
        return { ok: false, code: "conflict", latest: v };
      }
      return { ok: false, code: result as WireframeErrorCode };
    },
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
        wireframeActions={wireframeActions}
      />
    </div>
  );
}
