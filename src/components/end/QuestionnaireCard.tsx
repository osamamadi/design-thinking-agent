"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, CircleCheck, ClipboardList } from "lucide-react";
import { end } from "@/i18n/end.he";
import { he } from "@/i18n/he";
import type {
  QuestionnaireAnswer,
  QuestionnaireDefinition,
  QuestionnaireErrorCode,
  UseQuestionnaireResult,
} from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { groupBySection, QuestionItem, SectionHeading } from "./QuestionItem";

export interface QuestionnaireCardProps {
  /** null = no definition: the card is not shown. */
  definition: QuestionnaireDefinition | null;
  state: UseQuestionnaireResult;
}

type Answers = Record<string, QuestionnaireAnswer>;
type Mode = "form" | "saved" | "skipped";

/**
 * The paper's reflection questionnaire, grouped by section, each item in English with the Hebrew
 * under it. Voluntary: skip the whole of it, or answer every item and submit (no partial submit).
 * Skip and Submit sit apart, and nothing else on the page depends on it. Not shown when unavailable.
 */
export function QuestionnaireCard({ definition, state }: QuestionnaireCardProps) {
  const titleId = useId();
  if (state.status === "loading") return <CardSkeleton />;
  if (state.status === "error")
    return (
      <section aria-label={end.q.title} className="rounded-lg border border-line bg-surface-2 px-4">
        <ErrorState compact title={end.q.loadError} body={he.common.loadErrorHint} onRetry={state.refresh} />
      </section>
    );
  if (!state.available || !definition || definition.items.length === 0) return null;
  return <Card titleId={titleId} definition={definition} state={state} />;
}

function Card({
  titleId,
  definition,
  state,
}: QuestionnaireCardProps & { titleId: string; definition: QuestionnaireDefinition }) {
  const known = (a: Answers) =>
    Object.fromEntries(Object.entries(a).filter(([id]) => definition.items.some((i) => i.id === id)));
  const [mode, setMode] = useState<Mode>(state.submittedAt ? "saved" : "form");
  const [draft, setDraft] = useState<Answers>(() => known(state.answers));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<QuestionnaireErrorCode | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [moved, setMoved] = useState(false);

  // A newer saved copy arrived (after our submit, or from another tab): show it unless editing.
  const [seenAt, setSeenAt] = useState(state.submittedAt);
  if (state.submittedAt !== seenAt) {
    setSeenAt(state.submittedAt);
    if (mode !== "form" || saving) {
      setDraft(known(state.answers));
      if (state.submittedAt) setMode("saved");
    }
  }

  // After a mode change the old buttons are gone: the heading takes focus (and is read).
  useEffect(() => {
    if (moved) heading.current?.focus();
  }, [moved, mode]);
  const go = (next: Mode) => {
    setMode(next);
    setMoved(true);
  };

  const total = definition.items.length;
  const answered = definition.items.filter((i) => draft[i.id]).length;
  // No partial submit: the server refuses anything but every item answered.
  const complete = answered === total;

  const submit = async () => {
    if (!complete || saving) return;
    setSaving(true);
    setError(null);
    const result = await state.submit(draft);
    setSaving(false);
    if (result.ok) go("saved");
    else setError(result.code);
  };

  const setAnswer = (id: string, value: QuestionnaireAnswer | undefined) => {
    setError(null);
    setDraft((d) => {
      const next = { ...d };
      if (value) next[id] = value;
      else delete next[id];
      return next;
    });
  };

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-lg border border-line bg-surface-2/60 px-4 py-5 sm:px-6"
    >
      <div className="flex gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-ink">
          <ClipboardList className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 ref={heading} id={titleId} tabIndex={-1} className="rounded-xs text-lg font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
            {mode === "saved" ? end.q.savedTitle : mode === "skipped" ? end.q.skippedTitle : end.q.title}
          </h2>
          {mode === "form" && (
            <ul className="flex flex-col text-sm text-muted">
              {end.q.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {!definition.verified && (
        <p className="rounded-sm border border-dashed border-stage-define-ink/60 px-3 py-2 text-xs text-stage-define-ink">
          {end.q.sample}
        </p>
      )}

      {mode === "saved" ? (
        <div className="flex flex-col items-start gap-3">
          <p className="flex items-center gap-2 text-sm text-ink">
            <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
            {end.q.savedCount(answered, total)}
          </p>
          <Button variant="secondary" onClick={() => go("form")}>
            {end.q.change}
          </Button>
        </div>
      ) : mode === "skipped" ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted">{end.q.skippedBody}</p>
          <Button variant="secondary" onClick={() => go("form")}>
            {end.q.answerNow}
          </Button>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="flex flex-col gap-2"
        >
          <p className="text-sm text-muted">
            <span dir="ltr" lang="en" className="block">{end.q.instructionEn}</span>
            <span dir="rtl" className="block">{end.q.instructionHe}</span>
          </p>
          <div role="group" aria-label={end.q.itemsLabel} className="flex flex-col gap-4">
            {groupBySection(definition.items).map((group, g) => (
              <section key={`${g}-${group.section}`} aria-labelledby={`${titleId}-s${g}`} className="flex flex-col gap-1">
                <SectionHeading id={`${titleId}-s${g}`} section={group.section} />
                <ol className="flex flex-col divide-y divide-line">
                  {group.items.map(({ item, number }) => (
                    <QuestionItem
                      key={item.id}
                      item={item}
                      number={number}
                      labels={definition.answerLabels}
                      value={draft[item.id]}
                      onChange={(v) => setAnswer(item.id, v)}
                      disabled={saving}
                    />
                  ))}
                </ol>
              </section>
            ))}
          </div>

          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <p className="text-sm text-muted" aria-live="polite">
              {end.q.progress(answered, total)}
              {". "}
              {complete ? end.q.allAnswered : end.q.remaining(total - answered)}
            </p>
            {error && (
              <p role="alert" className="flex items-start gap-2 text-sm font-medium text-danger">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {end.q.errors[error]}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={!complete} loading={saving} loadingLabel={end.q.submitting}>
                {end.q.submit}
              </Button>
              {/* Skip sits apart at the far end, as a full button: skipping is an equal choice. */}
              <Button
                variant="secondary"
                className="ms-auto"
                disabled={saving}
                onClick={() => {
                  setError(null);
                  if (state.submittedAt) {
                    setDraft(known(state.answers));
                    go("saved");
                  } else go("skipped");
                }}
              >
                {state.submittedAt ? end.q.cancelChange : end.q.skip}
              </Button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}

function CardSkeleton() {
  return (
    <LoadingRegion label={he.common.loading} className="flex flex-col gap-4 rounded-lg border border-line bg-surface-2/60 px-4 py-5 sm:px-6">
      <div className="flex gap-3">
        <Skeleton className="size-10 rounded-md" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3.5 w-64 max-w-full" />
        </div>
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-5/6" />
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-12 rounded-md" />
            <Skeleton className="h-12 rounded-md" />
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}
