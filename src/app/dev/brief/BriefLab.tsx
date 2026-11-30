"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { cx } from "@/components/ui/cx";
import { Select, Toggle } from "../flow/FlowLab";
import { BriefAdminDemo, BriefFormDemo, BriefPanelDemo, BriefTableDemo } from "./demos";

const VIEWS = ["form", "panel", "admin", "table"] as const;
type View = (typeof VIEWS)[number];
export const SCENARIOS = [
  "loading",
  "loadError",
  "none",
  "filled",
  "overLimit",
  "saving",
  "saveError",
  "conflict",
  "teammate",
  "removed",
  "restored",
] as const;
export type Scenario = (typeof SCENARIOS)[number];

/** Every brief state on made-up data. Nothing here reaches the server. */
export function BriefLab() {
  const [view, setView] = useState<View>("form");
  const [scenario, setScenario] = useState<Scenario>("filled");
  const [long, setLong] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const d = he.dev;

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <div className="relative z-30 flex min-h-16 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 text-sm">
        <strong className="text-ink">{d.briefTitle}</strong>
        <Select
          label={d.view}
          value={view}
          options={VIEWS}
          names={d.briefViews}
          onChange={setView}
        />
        <Select
          label={d.state}
          value={scenario}
          options={SCENARIOS}
          names={d.briefScenarios}
          onChange={setScenario}
        />
        <Toggle label={d.longText} checked={long} onChange={setLong} />
        <Toggle label={d.narrow} checked={narrow} onChange={setNarrow} />
        <span className="text-xs text-faint">{d.briefAuto}</span>
        <ThemeToggle className="ms-auto" />
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div
          className={cx("mx-auto h-full", narrow ? "max-w-[375px] border-x border-line" : "w-full")}
        >
          {view === "form" ? (
            <BriefFormDemo key={`${scenario}-${long}`} scenario={scenario} long={long} />
          ) : view === "panel" ? (
            <BriefPanelDemo scenario={scenario} long={long} />
          ) : view === "admin" ? (
            <BriefAdminDemo key={scenario} scenario={scenario} long={long} />
          ) : (
            <BriefTableDemo />
          )}
        </div>
      </div>
    </div>
  );
}
