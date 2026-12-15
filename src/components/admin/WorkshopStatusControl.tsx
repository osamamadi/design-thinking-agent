"use client";

import { useEffect, useId, useRef, useState } from "react";
import { he } from "@/i18n/he";
import type { WorkshopStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";

export interface WorkshopStatusControlProps {
  name: string;
  status: WorkshopStatus;
  /** The status change is in flight. */
  pending: boolean;
  /** The last change failed (Hebrew text), else null. */
  error: string | null;
  onSetStatus: (status: WorkshopStatus) => void;
}

/**
 * Close (with an inline confirmation) / reopen one workshop. Used on the workshop list rows and
 * on the workshop view. Key it by status so a finished change drops the confirm step.
 */
export function WorkshopStatusControl({
  name,
  status,
  pending,
  error,
  onSetStatus,
}: WorkshopStatusControlProps) {
  const [confirming, setConfirming] = useState(false);
  const questionId = useId();
  const groupRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Set by Cancel / Esc so focus goes back to "Close" (not on first render).
  const returnFocus = useRef(false);

  useEffect(() => {
    if (confirming) {
      groupRef.current?.focus();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      closeRef.current?.focus();
    }
  }, [confirming]);

  function cancel() {
    if (pending) return;
    returnFocus.current = true;
    setConfirming(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "open" && confirming ? (
        // Focus lands on the group so its name and question are read; Esc cancels.
        <div
          ref={groupRef}
          role="group"
          tabIndex={-1}
          aria-label={he.admin.closeConfirmLabel(name)}
          aria-describedby={questionId}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              cancel();
            }
          }}
          className="flex flex-wrap items-center gap-2 rounded-md bg-danger-soft px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <p id={questionId} className="text-sm text-ink">
            {he.admin.closeConfirm}
          </p>
          <Button
            variant="primary"
            loading={pending}
            loadingLabel={he.admin.closing}
            onClick={() => onSetStatus("closed")}
          >
            {he.admin.closeDo}
          </Button>
          <Button variant="ghost" disabled={pending} onClick={cancel}>
            {he.admin.cancel}
          </Button>
        </div>
      ) : status === "open" ? (
        <Button
          ref={closeRef}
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
          onClick={() => onSetStatus("open")}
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
  );
}
