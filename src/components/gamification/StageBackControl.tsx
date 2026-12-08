"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, Loader2, Undo2 } from "lucide-react";
import { he } from "@/i18n/he";
import { isEarlier } from "@/lib/stage/order";
import { STAGES, type StageId, type UseStageActionsResult } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { cx } from "@/components/ui/cx";
import { stageIndex, stageTone } from "./stages";

export type BackActions = Pick<
  UseStageActionsResult,
  "pending" | "error" | "goBack" | "clearError"
>;

export interface StageBackControlProps {
  stage: StageId;
  actions: BackActions;
}

/**
 * "Previous stage" button in the stage strip. Pick an earlier stage, confirm, then goBack(to).
 * Hidden at the first stage. With only one earlier stage the list is skipped.
 */
export function StageBackControl({ stage, actions }: StageBackControlProps) {
  const earlier = STAGES.filter((s) => isEarlier(s, stage));
  const single = earlier.length === 1 ? earlier[0] : null;
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<StageId | null>(null);
  const [mine, setMine] = useState(false);
  const [done, setDone] = useState<StageId | null>(null);
  const titleId = useId();
  const list = useRef<HTMLUListElement>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);

  const target = chosen ?? single;
  const busy = mine && actions.pending;
  const error = mine ? actions.error : null;

  useEffect(() => {
    if (open && target) confirmBtn.current?.focus();
  }, [open, target]);

  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(null), 3000);
    return () => window.clearTimeout(t);
  }, [done]);

  if (earlier.length === 0) return null;

  const setOpenState = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setChosen(null);
      if (mine && !actions.pending) {
        setMine(false);
        actions.clearError();
      }
    }
  };

  const go = async () => {
    if (!target) return;
    setMine(true);
    const ok = await actions.goBack(target);
    if (ok) {
      setMine(false);
      setOpen(false);
      setChosen(null);
      setDone(target);
    }
  };

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(list.current?.querySelectorAll("button") ?? []);
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = e.key === "ArrowDown" ? 1 : -1;
    items[(at + step + items.length) % items.length]?.focus();
  };

  return (
    <>
      <Popover
        open={open}
        onOpenChange={setOpenState}
        labelledBy={titleId}
        anchor="container"
        trigger={(p) => (
          <button
            type="button"
            {...p}
            title={he.stage.back}
            className="inline-flex min-h-11 min-w-11 justify-center shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink aria-expanded:bg-surface-2 aria-expanded:text-ink"
          >
            {busy ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              <Undo2 aria-hidden className="size-4 rtl:-scale-x-100" />
            )}
            <span className="sr-only sm:not-sr-only">{he.stage.back}</span>
          </button>
        )}
      >
        {target ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <p id={titleId} className="text-base font-semibold text-ink">
                {he.stage.backConfirm(he.stages[target].label)}
              </p>
              <p className="text-sm text-muted">{he.stage.backKeep}</p>
            </div>
            {error === "workshop_closed" ? (
              // Not a failure to retry: the workshop is over. Calm text, and only a way out.
              <p role="status" className="rounded-sm bg-surface-2 px-3 py-2 text-sm text-ink">
                {he.stage.errors.workshop_closed}
              </p>
            ) : (
              error && (
                <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
                  <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {he.stage.errors[error]}
                </p>
              )
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                hidden={error === "workshop_closed"}
                ref={confirmBtn}
                onClick={() => void go()}
                loading={busy}
                loadingLabel={he.stage.backing}
                disabled={actions.pending && !busy}
              >
                {error ? he.common.retry : he.stage.backDo}
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => (single ? setOpenState(false) : setChosen(null))}
              >
                {he.stage.cancel}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p id={titleId} className="px-2 pb-1 text-sm font-semibold text-ink">
              {he.stage.backPick}
            </p>
            <ul ref={list} onKeyDown={onListKey} className="flex flex-col">
              {earlier.map((s) => (
                <li key={s}>
                  <StageOption id={s} onPick={() => setChosen(s)} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Popover>
      <span role="status" className="sr-only">
        {done ? he.stage.backDone(he.stages[done].label) : ""}
      </span>
    </>
  );
}

function StageOption({ id, onPick }: { id: StageId; onPick: () => void }) {
  const tone = stageTone[id];
  const t = he.stages[id];
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex min-h-11 w-full items-center gap-3 rounded-sm px-2 text-start text-sm transition-colors hover:bg-surface-2"
    >
      <span
        aria-hidden
        className={cx(
          "grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs font-bold text-on-note",
          tone.fill,
          tone.ring,
        )}
      >
        {stageIndex(id) + 1}
      </span>
      <span className={cx("min-w-0 flex-1 truncate font-medium", tone.ink)}>{t.label}</span>
      <bdi className="shrink-0 text-xs text-faint">{t.name}</bdi>
    </button>
  );
}
