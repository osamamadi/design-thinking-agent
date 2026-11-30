"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { BRIEF_FIELDS, type Brief } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { BriefVersionLine } from "./BriefVersionLine";
import { clean } from "./draft";

export interface BriefSummaryProps {
  brief: Brief;
  myUid?: string | null;
  /** Narrow panel: long fields are clamped behind one "show all". */
  compact?: boolean;
}

const LONG = 480; // characters in all fields before the panel clamps them

/**
 * The saved brief, read-only, as a sheet on a clipboard: the clip on the top edge is the one
 * object here. Only filled fields appear, in the form's order, with the source as the last fact.
 */
export function BriefSummary({ brief, myUid, compact }: BriefSummaryProps) {
  const [open, setOpen] = useState(false);
  const filled = BRIEF_FIELDS.filter((f) => clean(brief[f]) !== "");
  const total = filled.reduce((n, f) => n + brief[f].length, 0);
  const clamp = compact && !open && total > LONG;
  const b = he.brief;

  return (
    <div className="relative mt-2 rounded-md border border-line bg-paper px-4 pb-4 pt-5">
      <span
        aria-hidden
        className="absolute -top-2 start-1/2 flex h-4 w-14 items-center justify-center rounded-xs border border-line bg-surface-2 ltr:-translate-x-1/2 rtl:translate-x-1/2"
      >
        <span className="h-1 w-6 rounded-full bg-line" />
      </span>
      <BriefVersionLine brief={brief} myUid={myUid} className="mb-3" />
      <dl className="flex flex-col gap-3.5">
        {filled.map((f) => (
          <div key={f} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs font-medium text-faint">{b.fields[f].label}</dt>
            <dd
              dir={textDir(brief[f])}
              className={cx(
                "whitespace-pre-line text-start text-sm text-ink break-anywhere",
                clamp && "line-clamp-3",
              )}
            >
              {clean(brief[f])}
            </dd>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs font-medium text-faint">{b.sourceLabel}</dt>
          <dd className="text-sm text-ink">{b.sources[brief.source]}</dd>
        </div>
      </dl>
      {compact && total > LONG && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="-ms-2 mt-2 inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-primary-ink hover:bg-primary-soft"
        >
          {open ? he.artifacts.showLess : he.artifacts.showMore}
        </button>
      )}
    </div>
  );
}
