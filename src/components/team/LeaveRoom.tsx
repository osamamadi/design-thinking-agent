"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";

export interface LeaveRoomProps {
  /** Resolves with null when the student is out, or the Hebrew error to show. */
  onLeave: () => Promise<string | null>;
}

/**
 * "Leave room" with an inline confirm strip (the destructive pattern used across the app, no
 * modal). After a successful leave the spinner stays: the flow moves the student to /team.
 */
export function LeaveRoom({ onLeave }: LeaveRoomProps) {
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const startBtn = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  useEffect(() => {
    if (confirming) confirmBtn.current?.focus();
    else if (wasConfirming.current) startBtn.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  const leave = async () => {
    setLeaving(true);
    setError(null);
    const message = await onLeave();
    if (message) {
      setLeaving(false);
      setError(message);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {confirming ? (
        <div role="group" className="flex flex-col gap-2 rounded-md bg-danger-soft px-3 py-3">
          <p className="text-sm text-ink">{he.team.leaveConfirm}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              ref={confirmBtn}
              loading={leaving}
              loadingLabel={he.team.leaving}
              onClick={() => void leave()}
            >
              {error ? he.common.retry : he.team.leaveDo}
            </Button>
            <Button variant="ghost" disabled={leaving} onClick={() => setConfirming(false)}>
              {he.team.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          ref={startBtn}
          variant="ghost"
          className="-ms-2 self-start text-muted"
          onClick={() => {
            setError(null);
            setConfirming(true);
          }}
        >
          <LogOut aria-hidden className="size-4 rtl:-scale-x-100" />
          {he.team.leave}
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
