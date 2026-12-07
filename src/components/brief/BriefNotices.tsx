"use client";

import { useEffect, useRef } from "react";
import { ClipboardPen, GitCompareArrows, History, RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import type { Brief } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { BriefVersionLine } from "./BriefVersionLine";
import type { BriefKey } from "./draft";
import type { Incoming } from "./useBriefDraft";

/** Hebrew label of a field (or the source), as the form shows it. */
export const keyLabel = (key: BriefKey) =>
  key === "source" ? he.brief.sourceLabel : he.brief.fields[key].label;

/** "Updated from the new version, because only it changed them: customer, notes." */
function AutoLine({ keys }: { keys: BriefKey[] }) {
  if (keys.length === 0) return null;
  return (
    <p className="text-sm text-ink">
      {he.brief.autoUpdated(keys.map(keyLabel).join(he.brief.listJoin))}
    </p>
  );
}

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

/** A teammate saved while this form had no edits: it shows their version and names what changed. */
export function QuietNotice({ brief, auto }: { brief: Brief; auto: BriefKey[] }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-md bg-surface-2 px-3 py-2.5 text-sm text-ink"
    >
      <RefreshCw aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="break-anywhere">
          {he.brief.teammateQuiet(brief.savedByName || he.chat.teammate, brief.versionNumber)}
        </p>
        <AutoLine keys={auto} />
      </div>
    </div>
  );
}

/** A draft came back from this tab's storage, and the saved brief has not moved since. */
export function RestoredNotice({
  onDiscard,
  pasted = 0,
}: {
  onDiscard: () => void;
  /** Pasted characters kept with the restored draft (they still count when it is saved). */
  pasted?: number;
}) {
  const b = he.brief;
  return (
    <div
      role="status"
      className="flex gap-3 rounded-md border-s-4 border-note bg-surface-2 px-4 py-3"
    >
      <History aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold text-ink">{b.restoredTitle}</p>
        <p className="text-sm text-ink">{b.restoredBody}</p>
        {pasted > 0 && <p className="text-sm text-muted">{b.restoredPasted(pasted)}</p>}
        <Button variant="secondary" onClick={onDiscard} className="self-start">
          {b.discard}
        </Button>
      </div>
    </div>
  );
}

/**
 * A newer saved version next to unsaved edits: a refused save (conflict), a teammate's save while
 * typing, or a restored draft whose brief moved on. A conflict takes focus and scrolls here; the
 * others only announce themselves (never steal focus while typing).
 */
export function IncomingNotice({
  incoming,
  name,
  open,
  auto,
  myUid,
  onDiscard,
  pasted = 0,
}: {
  /** Restored drafts only: pasted characters kept with the draft. */
  pasted?: number;
  incoming: Incoming;
  name: string;
  /** Fields still waiting for a choice. */
  open: number;
  /** Fields filled in from the newer version. */
  auto: BriefKey[];
  myUid?: string | null;
  /** Restored drafts only: drop the unsaved text. */
  onDiscard?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const b = he.brief;
  const { reason } = incoming;
  const conflict = reason === "conflict";

  useEffect(() => {
    if (!conflict) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    ref.current?.focus({ preventScroll: true });
  }, [conflict, incoming.brief.versionId]);

  const title =
    reason === "conflict"
      ? b.conflictTitle(name)
      : reason === "teammate"
        ? b.teammateTitle(name)
        : b.restoredMovedTitle;
  const body =
    reason === "conflict"
      ? b.conflictBody
      : reason === "teammate"
        ? b.teammateBody
        : b.restoredMovedBody;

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
        <p className="text-sm font-semibold text-ink break-anywhere">{title}</p>
        <p className="text-sm text-ink">{body}</p>
        <BriefVersionLine brief={incoming.brief} myUid={myUid} />
        <AutoLine keys={auto} />
        {reason === "restored" && pasted > 0 && (
          <p className="text-sm text-muted">{b.restoredPasted(pasted)}</p>
        )}
        <p className="text-sm font-semibold text-primary-ink">
          {open > 0 ? b.differs(open) : b.resolved}
        </p>
        {onDiscard && (
          <Button variant="secondary" onClick={onDiscard} className="self-start">
            {b.discard}
          </Button>
        )}
      </div>
    </div>
  );
}
