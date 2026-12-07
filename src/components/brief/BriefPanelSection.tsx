"use client";

import Link from "next/link";
import { ClipboardPen, Pencil } from "lucide-react";
import { he } from "@/i18n/he";
import type { Brief, UseBriefResult } from "@/lib/types";
import { stageTone } from "@/components/gamification/stages";
import { buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { BriefSummary } from "./BriefSummary";
import { RealDataLabel } from "./RealDataLabel";

export interface BriefPanelData {
  status: UseBriefResult["status"];
  brief: Brief | null;
  /** `project.brief?.qualifies === true`. */
  based: boolean;
  onRetry?: () => void;
}

export interface BriefPanelSectionProps extends BriefPanelData {
  /** Students get the edit link (to /brief); the admin view leaves it out. */
  editHref?: string;
  myUid?: string | null;
  /** Narrow side panel / sheet: long text is clamped. */
  compact?: boolean;
  headingLevel?: 2 | 3;
}

/**
 * The brief at the top of "our work": heading with the empathy dot (the brief feeds Empathy), the
 * real-data label, then the saved sheet, or an invitation to write it.
 */
export function BriefPanelSection(props: BriefPanelSectionProps) {
  const { status, brief, based, onRetry, editHref, myUid, compact, headingLevel = 3 } = props;
  const H = headingLevel === 2 ? "h2" : "h3";
  const b = he.brief;
  const tone = stageTone.empathy;

  return (
    <section aria-label={b.panelTitle} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", tone.fill)} />
        <H className={cx("text-sm font-semibold", tone.ink)}>{b.panelTitle}</H>
        {editHref && status === "ready" && brief && (
          <Link
            href={editHref}
            className="-me-2 ms-auto inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-primary-ink hover:bg-primary-soft"
          >
            <Pencil aria-hidden className="size-4" />
            {b.edit}
          </Link>
        )}
      </div>
      {/* Only once loaded: `based` is false while loading, and must never flash "not based". */}
      {status === "ready" && <RealDataLabel based={based} className="self-start" />}

      {status === "loading" ? (
        <LoadingRegion label={he.common.loading} className="flex flex-col gap-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-16 rounded-md" />
        </LoadingRegion>
      ) : status === "error" ? (
        <ErrorState compact title={b.loadError} body={he.common.loadErrorHint} onRetry={onRetry} />
      ) : brief ? (
        <BriefSummary brief={brief} myUid={myUid} compact={compact} />
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-md border-2 border-dashed border-line px-4 py-4">
          <ClipboardPen aria-hidden className="size-6 text-faint" />
          <p className="text-sm text-muted">{editHref ? b.panelEmptyBody : b.adminEmpty}</p>
          {editHref && (
            <Link href={editHref} className={buttonClasses("secondary")}>
              {b.write}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
