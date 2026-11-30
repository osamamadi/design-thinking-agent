"use client";

import { useEffect, useRef } from "react";
import { ClipboardPen, GitCompareArrows, RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import type { Brief } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { BriefVersionLine } from "./BriefVersionLine";
import type { Incoming } from "./useBriefDraft";

/** No brief yet: what to write, and that one field is enough to start. */
export function IntroNotice() {
  const b = he.brief;
  return (
    <div className="flex gap-3">
      <span
        aria-hidden
        className="grid size-11 shrink-0 rotate-[-4deg] place-items-center rounded-xs bg-note text-on-note shadow-note motion-reduce:rotate-0"
      >
        <ClipboardPen className="size-5" />
      </span>
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-semibold text-ink">{b.noBriefTitle}</h2>
        <p className="text-sm text-muted">{b.noBriefBody}</p>
      </div>
    </div>
  );
}

/** A teammate saved while this form had no edits: it simply shows their version. */
export function QuietNotice({ brief }: { brief: Brief }) {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-md bg-surface-2 px-3 py-2.5 text-sm text-ink"
    >
      <RefreshCw aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
      {he.brief.teammateQuiet(brief.savedByName || he.chat.teammate, brief.versionNumber)}
    </p>
  );
}

/**
 * A teammate's newer version next to unsaved edits. A refused save (conflict) takes focus and
 * scrolls here; a save that just arrived while typing only announces itself (never steals focus).
 */
export function IncomingNotice({
  incoming,
  name,
  open,
  myUid,
}: {
  incoming: Incoming;
  name: string;
  /** Fields still waiting for a choice. */
  open: number;
  myUid?: string | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const b = he.brief;
  const conflict = incoming.reason === "conflict";

  useEffect(() => {
    if (!conflict) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    ref.current?.focus({ preventScroll: true });
  }, [conflict, incoming.brief.versionId]);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={conflict ? "alert" : "status"}
      className={cx(
        "flex scroll-mt-4 gap-3 rounded-md border-s-4 border-primary bg-primary-soft px-4 py-3 outline-none",
        "focus-visible:ring-2 focus-visible:ring-primary/40",
      )}
    >
      <GitCompareArrows aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-ink" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-sm font-semibold text-ink">
          {conflict ? b.conflictTitle(name) : b.teammateTitle(name)}
        </p>
        <p className="text-sm text-ink">{conflict ? b.conflictBody : b.teammateBody}</p>
        <BriefVersionLine brief={incoming.brief} myUid={myUid} />
        <p className="text-sm font-semibold text-primary-ink">
          {open > 0 ? b.differs(open) : b.resolved}
        </p>
      </div>
    </div>
  );
}
