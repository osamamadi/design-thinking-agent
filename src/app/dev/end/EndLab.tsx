"use client";

import { useMemo, useState } from "react";
import { end } from "@/i18n/end.he";
import { he } from "@/i18n/he";
import type {
  LoadStatus,
  Project,
  QuestionnaireAnswer,
  QuestionnaireDefinition,
  UseQuestionnaireResult,
} from "@/lib/types";
import { EndView } from "@/components/end/EndView";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { cx } from "@/components/ui/cx";
import { Select, Toggle } from "../flow/FlowLab";
import { mockProject, mockTeam } from "../flow/mocks";
import { mockArtifacts } from "../artifacts/mocks";
import { protoArtifacts } from "../prototype/mocks";

const DATAS = ["full", "partial", "empty"] as const;
const WORKSHOPS = ["closed", "open"] as const;
const SCREENS = ["ready", "loading", "error"] as const;
const QS = ["fresh", "saved", "loading", "error", "hidden"] as const;
type Q = (typeof QS)[number];
const SUBMITTED_AT = Date.UTC(2026, 11, 6, 12, 0);

// Placeholder items (NOT the paper's): the real definition is track A's one-file swap.
const SHORT_ITEMS = [
  "The companion helped me think instead of thinking for me.",
  "I wrote my own ideas before asking the companion for anything.",
  "Talking to real users changed what our team built.",
  "I would use a companion like this in another course.",
];
const LONG_ITEMS = [
  "When the companion asked me where a piece of information came from, I went back to our interview notes or to the customer instead of guessing, even when guessing would have been faster for the team.",
  "I usually accepted the companion's suggestions without changing them, because the wording sounded more professional than what our team would have written on its own during the workshop.",
  ...SHORT_ITEMS.slice(2),
  "Supercalifragilisticexpialidocious-Onboarding-Dashboard-Experience-Map: I understood every stage.",
];

function definition(long: boolean): QuestionnaireDefinition {
  const items = (long ? LONG_ITEMS : SHORT_ITEMS).map((text, i) => ({ id: `item${i + 1}`, text }));
  return {
    source: "PLACEHOLDER (dev mock)",
    verified: false,
    answerLabels: { agree: "Agree", disagree: "Disagree" },
    items,
  };
}

/** The end screen on fake data: every state, open and closed workshop, the questionnaire's states. */
export function EndLab() {
  const [data, setData] = useState<(typeof DATAS)[number]>("full");
  const [workshop, setWorkshop] = useState<(typeof WORKSHOPS)[number]>("closed");
  const [screen, setScreen] = useState<LoadStatus>("ready");
  const [q, setQ] = useState<Q>("fresh");
  const [fails, setFails] = useState(false);
  const [long, setLong] = useState(false);
  const [longItems, setLongItems] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [saved, setSaved] = useState<{ answers: Record<string, QuestionnaireAnswer>; at: number } | null>(null);
  const e = end.dev;
  const d = he.dev;

  const def = useMemo(() => definition(longItems), [longItems]);
  const team = useMemo(() => ({ ...mockTeam(undefined, long), workshopClosed: workshop === "closed" }), [long, workshop]);
  const project: Project = useMemo(() => {
    const base = mockProject(null);
    const artifacts =
      data === "full"
        ? protoArtifacts("everything", long)
        : data === "partial"
          ? mockArtifacts("chosen", long)
          : {};
    return {
      ...base,
      stage: data === "full" ? "test" : data === "partial" ? "ideate-convergent" : "empathy",
      stageHistory:
        data === "empty"
          ? []
          : [
              { from: "empathy", to: "define", at: 1, initiatedBy: "student", messagesInStage: 30 },
              { from: "define", to: "empathy", at: 2, initiatedBy: "student", messagesInStage: 6 },
              { from: "empathy", to: "define", at: 3, initiatedBy: "agent", messagesInStage: 12 },
              { from: "define", to: "ideate-divergent", at: 4, initiatedBy: "agent", messagesInStage: 22 },
              { from: "ideate-divergent", to: "ideate-convergent", at: 5, initiatedBy: "student", messagesInStage: 18 },
              ...(data === "full"
                ? ([
                    { from: "ideate-convergent", to: "prototype", at: 6, initiatedBy: "agent", messagesInStage: 15 },
                    { from: "prototype", to: "test", at: 7, initiatedBy: "student", messagesInStage: 20 },
                  ] as const)
                : []),
            ],
      artifacts,
    };
  }, [data, long]);

  const preset = q === "saved" ? { answers: { item1: "agree", item2: "disagree" } as const, at: SUBMITTED_AT } : null;
  const current = saved ?? preset;
  const state: UseQuestionnaireResult = {
    status: q === "loading" ? "loading" : q === "error" ? "error" : "ready",
    available: q !== "hidden",
    answers: current?.answers ?? {},
    submittedAt: current?.at ?? null,
    refresh: () => setQ("fresh"),
    submit: async (answers) => {
      await new Promise((r) => window.setTimeout(r, 800));
      if (fails) return { ok: false, code: "unknown" };
      setSaved({ answers, at: SUBMITTED_AT + 60_000 });
      return { ok: true };
    },
  };

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <div className="relative z-30 flex min-h-16 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 text-sm">
        <strong className="text-ink">{e.title}</strong>
        <Select label={e.data} value={data} options={DATAS} names={e.datas} onChange={setData} />
        <Select label={e.workshop} value={workshop} options={WORKSHOPS} names={e.workshops} onChange={setWorkshop} />
        <Select label={e.screen} value={screen} options={SCREENS} names={e.screens} onChange={setScreen} />
        <Select
          label={e.questionnaire}
          value={q}
          options={QS}
          names={e.questionnaires}
          onChange={(v) => {
            setQ(v);
            setSaved(null);
          }}
        />
        <Toggle label={e.submitFails} checked={fails} onChange={setFails} />
        <Toggle label={e.longItems} checked={longItems} onChange={setLongItems} />
        <Toggle label={d.longText} checked={long} onChange={setLong} />
        <Toggle label={d.narrow} checked={narrow} onChange={setNarrow} />
        <ThemeToggle className="ms-auto" />
      </div>
      <div className={cx("mx-auto w-full", narrow && "max-w-[375px] border-x border-line")}>
        <FlowFrame screen="end" gate="show" width="page">
          <EndView
            key={`${q}-${longItems}`}
            status={screen}
            team={team}
            project={project}
            closed={workshop === "closed"}
            questionnaire={{ definition: def, state }}
            onRetry={() => setScreen("ready")}
          />
        </FlowFrame>
      </div>
    </div>
  );
}
