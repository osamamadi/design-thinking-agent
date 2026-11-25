"use client";

import { useState } from "react";
import Link from "next/link";
import { he } from "@/i18n/he";
import type { AdminWorkshopSummary, LoadStatus, WorkshopStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { longDate } from "@/components/shell/dates";
import { CodeWithCopy, StatusBadge } from "./bits";

export interface WorkshopListProps {
  status: LoadStatus;
  workshops: AdminWorkshopSummary[];
  /** Admin: close/reopen controls. Staff: read-only rows. */
  canManage: boolean;
  /** Workshop id whose status change is in flight. */
  pendingId: string | null;
  /** Failed status change: { id, message }. */
  rowError: { id: string; message: string } | null;
  onSetStatus: (id: string, status: WorkshopStatus) => void;
  onRetry: () => void;
}

// md+: one grid row per workshop with a header row; below md each row stacks.
const GRID =
  "md:grid md:grid-cols-[minmax(0,1fr)_7rem_9rem_minmax(12rem,auto)] md:items-center md:gap-6";

/** One sheet of rows (not a card per workshop): newest first, each row opens the workshop. */
export function WorkshopList(props: WorkshopListProps) {
  const { status, workshops, canManage, onRetry } = props;
  if (status === "loading") {
    return (
      <LoadingRegion
        label={he.common.loading}
        className="flex flex-col gap-px rounded-lg border border-line bg-surface"
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-2 p-5">
            <Skeleton className="h-5 w-56 max-w-full" />
            <Skeleton className="h-4 w-36" />
          </div>
        ))}
      </LoadingRegion>
    );
  }
  if (status === "error") {
    return (
      <ErrorState title={he.admin.loadError} body={he.common.loadErrorHint} onRetry={onRetry} />
    );
  }
  if (workshops.length === 0) {
    return (
      <EmptyState
        title={he.admin.emptyTitle}
        body={canManage ? he.admin.emptyAdmin : he.admin.emptyStaff}
        className="rounded-lg border-2 border-dashed border-line"
      />
    );
  }
  const c = he.admin.columns;
  return (
    <div className="rounded-lg border border-line bg-surface shadow-1">
      <div
        aria-hidden
        className={cx("hidden border-b border-line px-5 py-2.5 text-xs text-faint md:grid", GRID)}
      >
        <span>{c.workshop}</span>
        <span>{c.teams}</span>
        <span>{c.status}</span>
        <span>{c.code}</span>
      </div>
      <ul aria-label={he.admin.workshopsLabel} className="divide-y divide-line">
        {workshops.map((w) => (
          // Keyed by status too: a finished close/reopen drops the confirm step.
          <WorkshopRow key={`${w.id}-${w.status}`} workshop={w} {...props} />
        ))}
      </ul>
    </div>
  );
}

function WorkshopRow({
  workshop: w,
  canManage,
  pendingId,
  rowError,
  onSetStatus,
}: WorkshopListProps & { workshop: AdminWorkshopSummary }) {
  const [confirming, setConfirming] = useState(false);
  const pending = pendingId === w.id;
  const error = rowError?.id === w.id ? rowError.message : null;

  return (
    <li className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-paper/60">
      <div className={cx("flex flex-col gap-2", GRID)}>
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link
            href={`/admin/workshops/${w.id}`}
            aria-label={he.admin.open(w.name)}
            className="min-h-11 content-center self-start text-lg font-semibold text-ink underline-offset-4 hover:underline md:min-h-0"
          >
            <span dir={textDir(w.name)} className="break-anywhere">
              {w.name}
            </span>
          </Link>
          <span className="text-sm text-faint">{he.admin.createdOn(longDate(w.createdAt))}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 md:contents">
          <span className="text-sm text-muted tabular-nums">{he.admin.teamCount(w.teamCount)}</span>
          <span>
            <StatusBadge status={w.status} short />
          </span>
        </div>
        <CodeWithCopy code={w.joinCode} />
      </div>

      {canManage && (
        <div className="flex flex-wrap items-center gap-2">
          {w.status === "open" && confirming ? (
            <div
              role="group"
              className="flex flex-wrap items-center gap-2 rounded-md bg-danger-soft px-3 py-2"
            >
              <p className="text-sm text-ink">{he.admin.closeConfirm}</p>
              <Button
                variant="primary"
                loading={pending}
                loadingLabel={he.admin.closing}
                onClick={() => onSetStatus(w.id, "closed")}
              >
                {he.admin.closeDo}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
                {he.admin.cancel}
              </Button>
            </div>
          ) : w.status === "open" ? (
            <Button
              variant="ghost"
              className="-ms-4 text-muted"
              onClick={() => setConfirming(true)}
            >
              {he.admin.close}
            </Button>
          ) : (
            <Button
              variant="secondary"
              loading={pending}
              loadingLabel={he.admin.reopening}
              onClick={() => onSetStatus(w.id, "open")}
            >
              {he.admin.reopen}
            </Button>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
