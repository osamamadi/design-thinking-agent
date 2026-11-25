// Team daily reply limit (pure): DAILY_REPLY_LIMIT companion replies per team per calendar day
// in Asia/Jerusalem. The count lives on the team doc (`dailyReplies = { day, count }`); a count
// stored for another day means "nothing used today" (no reset job needed).
import { DAILY_REPLY_LIMIT, type Team } from "@/lib/types";

export const DAILY_LIMIT_TIME_ZONE = "Asia/Jerusalem";

export type DailyReplies = Team["dailyReplies"];

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: DAILY_LIMIT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "YYYY-MM-DD" of `now` (epoch ms) in Asia/Jerusalem. */
export function dayKey(now: number): string {
  const parts = Object.fromEntries(
    dayFormat.formatToParts(new Date(now)).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Companion replies the team already used today. */
export function repliesToday(daily: DailyReplies, now: number): number {
  return daily.day === dayKey(now) ? daily.count : 0;
}

export function isDailyLimitReached(
  daily: DailyReplies,
  now: number,
  limit: number = DAILY_REPLY_LIMIT,
): boolean {
  return repliesToday(daily, now) >= limit;
}

/** The value after one more counted reply. */
export function nextDailyReplies(daily: DailyReplies, now: number): DailyReplies {
  return { day: dayKey(now), count: repliesToday(daily, now) + 1 };
}
