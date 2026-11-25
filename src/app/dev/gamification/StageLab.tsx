"use client";

import { useCallback, useMemo, useState } from "react";
import { he } from "@/i18n/he";
import {
  STAGES,
  type PendingTransition,
  type PersonaArtifact,
  type StageErrorCode,
  type StageId,
  type UseStageActionsResult,
} from "@/lib/types";
import { nextStage } from "@/lib/stage/order";
import { Button } from "@/components/ui/Button";
import { Composer } from "@/components/chat/Composer";
import { StageStrip } from "@/components/chat/StageStrip";
import { StageTransitionCard } from "@/components/chat/StageTransitionCard";
import { StageJourneyBar } from "@/components/gamification/StageJourneyBar";

// Dev-only mock data. Not UI copy, so it lives here instead of he.ts.
const SHORT_REASON = "שמעתם שלושה סיפורים שונים וכתבתם פרסונה במילים שלכם.";
const LONG_REASON =
  "Persona של מאיה, סטודנטית שנה ראשונה שמגיעה לקמפוס באוטובוס של 07:10, כבר מבוססת על שני ראיונות ותצפית אחת, ואתם חוזרים שוב ושוב לאותו כאב: היא לא יודעת למי לפנות כשהמערכת קורסת לפני הגשה. נראה שזה הזמן לנסח את הבעיה ב‑Define.";
const PERSONAS: Record<"short" | "long" | "blank", string> = {
  short: "מאיה, 19, סטודנטית שנה ראשונה. גרה רחוק מהקמפוס ומרגישה לבד מול המערכת.",
  long: Array.from(
    { length: 6 },
    (_, i) =>
      `פסקה ${i + 1}: מאיה (Maya) עובדת במשמרות ב‑Starbucks בערבים, ולכן הזמן היחיד שלה ללמוד הוא באוטובוס. היא אמרה בראיון: "אני לא רוצה עוד אפליקציה, אני רוצה שמישהו יענה לי". היא סומכת על חברים מהקבוצה ב‑WhatsApp יותר מאשר על אתר האוניברסיטה.`,
  ).join("\n\n"),
  blank: "   ",
};

// Fixed time: Date.now() during render breaks prerendering (cacheComponents).
const MOCK_SAVED_AT = Date.UTC(2026, 10, 20, 9, 30);

type Outcome = "ok" | StageErrorCode;
type PersonaMode = "none" | keyof typeof PERSONAS;

const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

export function StageLab() {
  const [stage, setStage] = useState<StageId>("empathy");
  const [completed, setCompleted] = useState<StageId[]>([]);
  const [pendingT, setPendingT] = useState<PendingTransition | null>(null);
  const [personaMode, setPersonaMode] = useState<PersonaMode>("short");
  const [outcome, setOutcome] = useState<Outcome>("ok");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<StageErrorCode | null>(null);
  const [loading, setLoading] = useState(false);

  const persona: PersonaArtifact | undefined =
    personaMode === "none"
      ? undefined
      : { content: PERSONAS[personaMode], updatedAt: MOCK_SAVED_AT, version: 1 };

  const run = useCallback(
    async (apply: () => void) => {
      setPending(true);
      setError(null);
      await wait(1100);
      setPending(false);
      if (outcome !== "ok") {
        setError(outcome);
        if (outcome === "not_allowed") setPendingT(null);
        return false;
      }
      apply();
      return true;
    },
    [outcome],
  );

  const actions: UseStageActionsResult = useMemo(
    () => ({
      pending,
      error,
      clearError: () => setError(null),
      dismissTransition: () => run(() => setPendingT(null)),
      confirmTransition: () =>
        run(() => {
          if (!pendingT) return;
          setCompleted((c) => [...new Set([...c, stage])]);
          setStage(pendingT.to);
          setPendingT(null);
        }),
      goBack: (to: StageId) =>
        run(() => {
          setCompleted((c) => c.filter((s) => STAGES.indexOf(s) < STAGES.indexOf(to)));
          setStage(to);
          setPendingT(null);
        }),
    }),
    [pending, error, run, pendingT, stage],
  );

  const suggest = (reason: string) => {
    const to = nextStage(stage);
    if (to) setPendingT({ to, reason, suggestedAt: Date.now() });
  };

  const pick = <T,>(value: T, current: T, set: (v: T) => void, label: string) => (
    <Button
      key={label}
      variant={value === current ? "primary" : "ghost"}
      onClick={() => set(value)}
    >
      {label}
    </Button>
  );

  return (
    <section className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-ink">{he.dev.stageLabTitle}</h2>
        <p className="text-sm text-muted">{he.dev.stageLabIntro}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {STAGES.map((s) =>
          pick(
            s,
            stage,
            (v) => {
              setStage(v);
              setCompleted(STAGES.slice(0, STAGES.indexOf(v)));
            },
            he.stages[s].label,
          ),
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => suggest(SHORT_REASON)}>
          {he.dev.suggest}
        </Button>
        <Button variant="secondary" onClick={() => suggest(LONG_REASON)}>
          {he.dev.longSuggest}
        </Button>
        <Button variant="ghost" onClick={() => setPendingT(null)}>
          {he.dev.clearSuggest}
        </Button>
        {pick(true, loading, setLoading, he.dev.loadingState)}
        {pick(false, loading, setLoading, he.dev.readyState)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">{he.dev.outcome}:</span>
        {pick<Outcome>("ok", outcome, setOutcome, he.dev.outcomeOk)}
        {pick<Outcome>("network", outcome, setOutcome, he.dev.outcomeError)}
        {pick<Outcome>("not_allowed", outcome, setOutcome, he.dev.outcomeStale)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">{he.dev.persona}:</span>
        {pick<PersonaMode>("none", personaMode, setPersonaMode, he.dev.personaNone)}
        {pick<PersonaMode>("short", personaMode, setPersonaMode, he.dev.personaShort)}
        {pick<PersonaMode>("long", personaMode, setPersonaMode, he.dev.personaLong)}
        {pick<PersonaMode>("blank", personaMode, setPersonaMode, he.dev.personaBlank)}
      </div>

      {/* Mock chat column: bar + strip, empty space, card + composer. */}
      <div className="flex min-h-[28rem] flex-col overflow-hidden rounded-lg border border-line bg-paper">
        <div className="border-b border-line px-2 pt-3 sm:px-4">
          <div className="mx-auto w-full max-w-md px-1 sm:px-3">
            <StageJourneyBar stage={stage} completed={completed} loading={loading} />
          </div>
          <div className="pb-1 pt-1.5">
            <StageStrip stage={stage} loading={loading} actions={actions} persona={persona} />
          </div>
        </div>
        <div className="flex-1" />
        <StageTransitionCard transition={pendingT} actions={actions} />
        <Composer onSend={() => {}} onStop={() => {}} isStreaming={false} />
      </div>
    </section>
  );
}
