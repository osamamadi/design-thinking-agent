"use client";

import { useSyncExternalStore } from "react";
import { he } from "@/i18n/he";
import { relativeDay } from "@/components/shell/dates";

/**
 * A shared clock for "5 minutes ago" labels. It reads Date.now() only in the browser, after
 * mount (never during prerender: cacheComponents warns on that), and ticks every 15 s.
 * The server snapshot is 0, which callers treat as "unknown yet".
 */
let now = 0;
const listeners = new Set<() => void>();
let timer: number | undefined;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) {
    now = Date.now();
    timer = window.setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 15_000);
  }
  cb();
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) window.clearInterval(timer);
  };
}

/** Current time in ms, or 0 before the first client tick. */
export function useNow(): number {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => 0,
  );
}

const rtf = new Intl.RelativeTimeFormat("he", { numeric: "auto" });
const full = new Intl.DateTimeFormat("he-IL", {
  weekday: "short",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const stamp = new Intl.DateTimeFormat("he-IL", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** "לפני 5 דקות", "לפני 3 שעות", then the day ("אתמול", "12 בנוב׳"). Empty before the clock starts. */
export function ago(ms: number, current: number): string {
  if (!current) return "";
  const sec = Math.round((current - ms) / 1000);
  if (sec < 45) return he.admin.justNow;
  const min = Math.round(sec / 60);
  if (min < 60) return rtf.format(-min, "minute");
  const hours = Math.round(min / 60);
  if (hours < 12) return rtf.format(-hours, "hour");
  return relativeDay(ms, current);
}

/** Absolute date + time, for titles and the timelines. Deterministic (no clock read). */
export const fullDate = (ms: number) => full.format(ms);
export const shortStamp = (ms: number) => stamp.format(ms);
