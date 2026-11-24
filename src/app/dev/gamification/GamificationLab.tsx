"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { BADGE_IDS, STAGES, type BadgeId, type LoadStatus, type UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { BadgeGrid } from "@/components/gamification/BadgeGrid";
import { BadgeUnlock } from "@/components/gamification/BadgeUnlock";
import { Celebration } from "@/components/gamification/Celebration";
import { ProgressRing } from "@/components/gamification/ProgressRing";
import { StageJourneyBar } from "@/components/gamification/StageJourneyBar";
import { journeyPercent, stageTone } from "@/components/gamification/stages";
import { StageLab } from "./StageLab";

type Badges = UserProfile["badges"];

export function GamificationLab() {
  const [i, setI] = useState(1);
  const [badges, setBadges] = useState<Badges>({});
  const [fresh, setFresh] = useState<BadgeId[]>([]);
  const [party, setParty] = useState(false);
  const [listStatus, setListStatus] = useState<LoadStatus>("ready");

  const stage = STAGES[i];
  const completed = STAGES.slice(0, i);
  const pct = journeyPercent(stage, completed);

  const unlockNext = () => {
    const next = BADGE_IDS.find((b) => !badges[b]);
    if (!next) return;
    setBadges((b) => ({ ...b, [next]: { unlockedAt: Date.now() } }));
    setFresh([next]);
  };
  const advance = () => {
    if (i >= STAGES.length - 1) return;
    setI(i + 1);
    setParty(true);
  };

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">{he.dev.title}</h1>
          <p className="text-muted">{he.dev.intro}</p>
        </div>
        <ThemeToggle />
      </header>

      <section className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setI(Math.max(0, i - 1))}>
            {he.dev.prevStage}
          </Button>
          <Button onClick={advance}>{he.dev.celebrate}</Button>
          <Button
            variant="ghost"
            onClick={() => {
              setI(0);
              setBadges({});
            }}
          >
            {he.dev.reset}
          </Button>
          <span className={`ms-auto text-sm font-medium ${stageTone[stage].ink}`}>
            {he.dev.stage}: {he.stages[stage].label} (<bdi>{he.stages[stage].name}</bdi>)
          </span>
        </div>
        <StageJourneyBar stage={stage} completed={completed} variant="full" />
        <StageJourneyBar stage={stage} completed={completed} />
        <div className="flex flex-wrap items-center gap-6">
          <ProgressRing size="lg" value={pct} label={he.gamification.overallProgress} />
          <ProgressRing
            value={pct}
            label={he.gamification.conversationProgress}
            color={stageTone[stage].cssFill}
          />
          <ProgressRing size="sm" value={pct} label={he.gamification.conversationProgress} />
          <ProgressRing size="md" value={0} label={he.dev.emptyState} />
          <ProgressRing size="md" value={0} loading label={he.dev.loadingState} />
        </div>
      </section>

      <section className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap gap-2">
          <Button variant="note" onClick={unlockNext}>
            {he.dev.unlock}
          </Button>
          {(["ready", "loading", "error"] as const).map((s) => (
            <Button
              key={s}
              variant={listStatus === s ? "primary" : "ghost"}
              onClick={() => setListStatus(s)}
            >
              {s === "ready"
                ? he.dev.readyState
                : s === "loading"
                  ? he.dev.loadingState
                  : he.dev.errorState}
            </Button>
          ))}
        </div>
        <BadgeGrid badges={badges} status={listStatus} onRetry={() => setListStatus("ready")} />
        <StageJourneyBar stage={null} />
        <StageJourneyBar stage={null} loading />
      </section>

      <StageLab />

      <BadgeUnlock badges={fresh} onDismiss={() => setFresh([])} />
      <Celebration show={party} onDone={() => setParty(false)} />
      {party && (
        <p role="status" className="sr-only">
          {he.gamification.stageDone(he.stages[STAGES[i - 1] ?? stage].name)}
        </p>
      )}
    </main>
  );
}
