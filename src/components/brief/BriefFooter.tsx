"use client";

import { forwardRef, useEffect, useId, useRef } from "react";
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
  /** A teammate's version still waits for "take theirs" / "keep mine" in some field. */
  unresolved?: boolean;
}

const num = new Intl.NumberFormat("he-IL");

/**
 * Sticky bottom of the sheet: where the brief stands (version, or "not saved yet"), the live
 * counter, the save result, and Save. Save is off while saving, when empty, over the limit, when
 * nothing changed, or while a comparison is unresolved; the reason is shown next to it.
 * The ref is the bar itself (the form keeps focused fields clear of it).
 */
export const BriefFooter = forwardRef<HTMLDivElement, BriefFooterProps>(function BriefFooter(
  props,
  ref,
) {
  const { brief, myUid, length, empty, dirty, saving, outcome, unresolved } = props;
  const b = he.brief;
  const reasonId = useId();
  const statusRef = useRef<HTMLDivElement>(null);
  const over = length > BRIEF_MAX_CHARS;
  const canSave = !saving && !empty && !over && !unresolved && (dirty || !brief);
  const removed = outcome?.kind === "saved" ? outcome.removed : null;
  const removedAny = !!removed && removed.emails + removed.phones > 0;

  // Save disables the button that was pressed: keep keyboard focus in the bar, on the status
  // line, instead of letting it fall to the page.
  useEffect(() => {
    if (!saving) return;
    const active = document.activeElement;
    if (!active || active === document.body || (active as HTMLButtonElement).disabled)
      statusRef.current?.focus({ preventScroll: true });
  }, [saving]);

  const announce =
    outcome?.kind === "saved"
      ? [b.saved(outcome.version), removedAny ? b.removed(removed.emails, removed.phones) : ""]
          .filter(Boolean)
          .join(" ")
      : "";
  const reason = unresolved
    ? b.unresolvedCantSave
    : over
      ? b.tooLong(num.format(length - BRIEF_MAX_CHARS))
      : empty && brief
        ? b.emptyCantSave
        : null;

  return (
    <div
      ref={ref}
      className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-lg border-t border-line bg-surface/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-7"
    >
      {/* Always in the tree (never display:none), so screen readers announce what is put in it. */}
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
      {outcome?.kind === "saved" && (
        <div aria-hidden className="flex flex-col gap-2">
          <p className="flex items-center gap-2 text-sm font-medium text-success">
            <CircleCheck className="size-4 shrink-0" />
            {b.saved(outcome.version)}
          </p>
          {removedAny && removed && (
            <p className="flex items-start gap-2 rounded-md bg-stage-define-soft px-3 py-2 text-sm text-stage-define-ink">
              <Eraser className="mt-0.5 size-4 shrink-0" />
              {b.removed(removed.emails, removed.phones)}
            </p>
          )}
        </div>
      )}
      {outcome?.kind === "error" && (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {b.errors[outcome.code]}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          ref={statusRef}
          tabIndex={-1}
          className="flex min-w-0 flex-col gap-0.5 rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {dirty ? (
            <p className="text-sm font-medium text-ink">{b.unsaved}</p>
          ) : brief ? (
            <BriefVersionLine brief={brief} myUid={myUid} />
          ) : null}
          {reason && (
            <p
              id={reasonId}
              aria-live="polite"
              className={cx(
                "text-sm",
                unresolved ? "font-medium text-primary-ink" : over ? "text-danger" : "text-muted",
              )}
            >
              {reason}
            </p>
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
            aria-describedby={reason ? reasonId : undefined}
            className="flex-1 sm:flex-none"
          >
            {b.save}
          </Button>
        </div>
      </div>
    </div>
  );
});
