"use client";

import { CircleAlert, CircleCheck, Eraser } from "lucide-react";
import { he } from "@/i18n/he";
import { BRIEF_MAX_CHARS, type Brief } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { BriefVersionLine } from "./BriefVersionLine";
import type { SaveOutcome } from "./useBriefDraft";

export interface BriefFooterProps {
  brief: Brief | null;
  myUid?: string | null;
  length: number;
  empty: boolean;
  dirty: boolean;
  saving: boolean;
  outcome: SaveOutcome | null;
}

const num = new Intl.NumberFormat("he-IL");

/**
 * Sticky bottom of the sheet: where the brief stands (version, or "not saved yet"), the live
 * counter, the save result, and Save. Save is off while saving, when empty, over the limit, or
 * when nothing changed.
 */
export function BriefFooter(props: BriefFooterProps) {
  const { brief, myUid, length, empty, dirty, saving, outcome } = props;
  const b = he.brief;
  const over = length > BRIEF_MAX_CHARS;
  const canSave = !saving && !empty && !over && (dirty || !brief);
  const removed = outcome?.kind === "saved" ? outcome.removed : null;
  const removedAny = !!removed && removed.emails + removed.phones > 0;

  return (
    <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-lg border-t border-line bg-surface/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-7">
      {/* One live region for the save result, mounted before it changes so it is announced. */}
      <div role="status" aria-live="polite" className="empty:hidden">
        {outcome?.kind === "saved" && (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-2 text-sm font-medium text-success">
              <CircleCheck aria-hidden className="size-4 shrink-0" />
              {b.saved(outcome.version)}
            </p>
            {removedAny && removed && (
              <p className="flex items-start gap-2 rounded-md bg-stage-define-soft px-3 py-2 text-sm text-stage-define-ink">
                <Eraser aria-hidden className="mt-0.5 size-4 shrink-0" />
                {b.removed(removed.emails, removed.phones)}
              </p>
            )}
          </div>
        )}
      </div>
      {outcome?.kind === "error" && (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {b.errors[outcome.code]}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          {dirty ? (
            <p className="text-sm font-medium text-ink">{b.unsaved}</p>
          ) : brief ? (
            <BriefVersionLine brief={brief} myUid={myUid} />
          ) : null}
          {over ? (
            <p aria-live="polite" className="text-sm text-danger">
              {b.tooLong(num.format(length - BRIEF_MAX_CHARS))}
            </p>
          ) : (
            empty && brief && <p className="text-sm text-muted">{b.emptyCantSave}</p>
          )}
        </div>
        <div className="flex items-center gap-4">
          <p
            className={cx(
              "shrink-0 text-sm tabular-nums",
              over ? "font-semibold text-danger" : "text-muted",
            )}
          >
            <span aria-hidden dir="ltr">
              {b.count(num.format(length), num.format(BRIEF_MAX_CHARS))}
            </span>
            <span className="sr-only">
              {b.countLabel(num.format(length), num.format(BRIEF_MAX_CHARS))}
            </span>
          </p>
          <Button
            type="submit"
            disabled={!canSave}
            loading={saving}
            loadingLabel={b.saving}
            className="flex-1 sm:flex-none"
          >
            {b.save}
          </Button>
        </div>
      </div>
    </div>
  );
}
