"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { he } from "@/i18n/he";

/**
 * A throttled code field (`too_many_attempts`): how long it stays locked, and when that was heard.
 * Build it in the event handler that got the answer (`lockoutFrom`), never during render.
 */
export interface Lockout {
  sec: number;
  at: number;
}

/** Fallback when the server sent no `retryAfterSec` (the first lock is 60 s). */
const DEFAULT_LOCK_SEC = 60;

export function lockoutFrom(retryAfterSec: number | undefined): Lockout {
  const sec = retryAfterSec && retryAfterSec > 0 ? Math.ceil(retryAfterSec) : DEFAULT_LOCK_SEC;
  return { sec, at: Date.now() };
}

/**
 * Seconds left on `lockout` (0 = free). Ticks twice a second while locked; the first render
 * uses the full `sec`, so no clock is read during render.
 */
export function useLockout(lockout: Lockout | null): number {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!lockout) return;
    const end = lockout.at + lockout.sec * 1000;
    const id = window.setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= end) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [lockout]);
  if (!lockout) return 0;
  if (now === null) return lockout.sec;
  const left = Math.ceil((lockout.at + lockout.sec * 1000 - now) / 1000);
  return Math.min(lockout.sec, Math.max(0, left));
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/**
 * The lock message with a live m:ss countdown. Screen readers hear the message once (rounded to
 * minutes), not every tick; "you can try again" is announced when it ends.
 */
export function LockoutNote({ lockout, left }: { lockout: Lockout; left: number }) {
  if (left <= 0) {
    return (
      <p role="status" className="text-sm font-medium text-ink">
        {he.lockout.over}
      </p>
    );
  }
  return (
    <p
      role="alert"
      className="flex flex-wrap items-center justify-center gap-x-1.5 text-sm text-danger"
    >
      <Clock aria-hidden className="size-4 shrink-0" />
      <span>{he.lockout.title}</span>
      <span className="sr-only">{he.lockout.retryInSr(lockout.sec)}</span>
      <span aria-hidden>
        {he.lockout.retryIn}{" "}
        <bdi dir="ltr" className="inline-block min-w-[4ch] font-semibold tabular-nums">
          {clock(left)}
        </bdi>
      </span>
    </p>
  );
}
