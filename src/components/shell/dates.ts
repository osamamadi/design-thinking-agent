import { he } from "@/i18n/he";

const time = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit" });
const short = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short" });
const long = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", year: "numeric" });

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "היום 14:20", "אתמול", "12 בנוב׳". Client-only (uses the viewer's clock and time zone). */
export function relativeDay(ms: number, now = Date.now()): string {
  const diff = Math.round((dayStart(new Date(now)) - dayStart(new Date(ms))) / 86_400_000);
  if (diff <= 0) return `${he.shell.today} ${time.format(ms)}`;
  if (diff === 1) return he.shell.yesterday;
  return new Date(ms).getFullYear() === new Date(now).getFullYear()
    ? short.format(ms)
    : long.format(ms);
}

export const clock = (ms: number) => time.format(ms);

const dateOnly = new Intl.DateTimeFormat("he-IL", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
/** "25 בנובמבר 2026". */
export const longDate = (ms: number) => dateOnly.format(ms);
