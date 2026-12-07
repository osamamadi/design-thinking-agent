"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CircleAlert, CircleCheck, RotateCcw } from "lucide-react";
import { he } from "@/i18n/he";
import type { PendingTransition, StageId, UseStageActionsResult } from "@/lib/types";
import { transition } from "@/components/motion";
import { Button } from "@/components/ui/Button";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { stageIndex, stageTone } from "@/components/gamification/stages";

export type TransitionActions = Pick<
  UseStageActionsResult,
  "pending" | "error" | "confirmTransition" | "dismissTransition" | "clearError"
>;

export interface StageTransitionCardProps {
  transition: PendingTransition | null;
  actions: TransitionActions;
}

type Act = "confirm" | "dismiss";
const SUCCESS_MS = 3200;

/**
 * The companion's "ready to move on?" suggestion, pinned above the composer. Never takes focus,
 * so typing continues. Holds the suggestion on screen while a request runs (the listener may
 * clear it first), then shows a short self-dismissing note after confirming.
 */
export function StageTransitionCard({ transition: pending, actions }: StageTransitionCardProps) {
  const [held, setHeld] = useState<PendingTransition | null>(null);
  const [last, setLast] = useState<Act | null>(null);
  const [moved, setMoved] = useState<StageId | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (!moved) return;
    const t = window.setTimeout(() => setMoved(null), SUCCESS_MS);
    return () => window.clearTimeout(t);
  }, [moved]);

  const shown = held ?? pending;
  const error = last ? actions.error : null;
  const busy = last !== null && actions.pending;
  // Nothing to retry: the suggestion is gone, or the workshop was closed (no stage moves any more).
  const stale = error === "not_allowed" || error === "not_found" || error === "workshop_closed";

  const run = async (act: Act) => {
    if (!shown) return;
    setHeld(shown);
    setLast(act);
    const ok = await (act === "confirm"
      ? actions.confirmTransition()
      : actions.dismissTransition());
    if (!ok) return;
    if (act === "confirm") setMoved(shown.to);
    setHeld(null);
    setLast(null);
  };

  const close = () => {
    actions.clearError();
    setHeld(null);
    setLast(null);
  };

  const key = moved ? `moved-${moved}` : shown ? `card-${shown.to}` : null;

  return (
    <div className="shrink-0 px-3 sm:px-6">
      <AnimatePresence mode="wait" initial={false}>
        {key && (
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: transition.base }}
            exit={{ opacity: 0, y: 6, transition: transition.fast }}
            className="mx-auto w-full max-w-measure pb-2 pt-1"
          >
            {moved ? (
              <MovedNote to={moved} />
            ) : shown ? (
              <section
                aria-labelledby={titleId}
                className={cx(
                  "flex gap-3 rounded-lg border border-line p-3 shadow-2 sm:gap-4 sm:p-4",
                  stageTone[shown.to].soft,
                )}
              >
                <motion.span
                  aria-hidden
                  initial={{ rotate: 8, scale: 0.7 }}
                  animate={{ rotate: -4, scale: 1 }}
                  transition={transition.pop}
                  className={cx(
                    "grid size-11 shrink-0 place-items-center rounded-xs border-2 text-xl font-bold text-on-note shadow-note",
                    stageTone[shown.to].fill,
                    stageTone[shown.to].ring,
                  )}
                >
                  {stageIndex(shown.to) + 1}
                </motion.span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <h2 id={titleId} className="text-base font-semibold text-ink">
                    {he.stage.transitionTitle(he.stages[shown.to].label)}
                  </h2>
                  {shown.reason.trim() && (
                    <p dir={textDir(shown.reason)} className="break-anywhere text-sm text-muted">
                      {shown.reason.trim()}
                    </p>
                  )}
                  {error === "workshop_closed" ? (
                    <p role="status" className="mt-1 text-sm text-ink">
                      {he.stage.errors.workshop_closed}
                    </p>
                  ) : (
                    error && (
                      <p role="alert" className="mt-1 flex items-start gap-1.5 text-sm text-danger">
                        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                        {he.stage.errors[error]}
                      </p>
                    )
                  )}
                  {stale ? (
                    <div className="mt-1">
                      <Button variant="secondary" onClick={close}>
                        {he.common.close}
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        onClick={() => void run("confirm")}
                        loading={busy && last === "confirm"}
                        loadingLabel={he.stage.confirming}
                        disabled={actions.pending}
                      >
                        <Label
                          retry={error !== null && last === "confirm"}
                          text={he.stage.confirm}
                        />
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => void run("dismiss")}
                        loading={busy && last === "dismiss"}
                        loadingLabel={he.stage.dismissing}
                        disabled={actions.pending}
                      >
                        <Label
                          retry={error !== null && last === "dismiss"}
                          text={he.stage.notYet}
                        />
                      </Button>
                    </div>
                  )}
                </div>
              </section>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
      <span role="status" className="sr-only">
        {moved
          ? he.stage.movedTo(he.stages[moved].label)
          : shown
            ? he.stage.transitionAnnounce(he.stages[shown.to].label)
            : ""}
      </span>
    </div>
  );
}

function MovedNote({ to }: { to: StageId }) {
  const tone = stageTone[to];
  return (
    <p
      className={cx(
        "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
        tone.soft,
        tone.ink,
      )}
    >
      <CircleCheck aria-hidden className="size-4 shrink-0" />
      {he.stage.movedTo(he.stages[to].label)}
    </p>
  );
}

/** The button whose request failed turns into the retry. */
function Label({ retry, text }: { retry: boolean; text: string }) {
  if (!retry) return <>{text}</>;
  return (
    <>
      <RotateCcw aria-hidden className="size-4" />
      {he.common.retry}
    </>
  );
}
