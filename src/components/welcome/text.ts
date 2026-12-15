// Pure text mapping for the welcome-back card: keys from src/lib/welcome/summary.ts -> Hebrew.
import { he } from "@/i18n/he";
import { welcome } from "@/i18n/welcome.he";
import type { SinceItem, WelcomeSummary } from "@/lib/types";

/** At most this many "since you were here" phrases on the card's one line. */
export const MAX_SINCE_PHRASES = 3;

/** The "next step" text (without the "השלב הבא:" label). */
export function nextStepText(next: WelcomeSummary["next"]): string {
  const entry = welcome.next[next.key];
  if (typeof entry === "string") return entry;
  const have = next.params?.have ?? 0;
  const need = next.params?.need ?? 0;
  return entry(Math.max(1, need - have));
}

/** One short phrase for one thing that changed, or null when there is nothing to say. */
export function sinceText(item: SinceItem): string | null {
  if (item.kind === "stage") {
    return item.stage ? welcome.stageMoved(he.stages[item.stage].label) : null;
  }
  if (!item.type) return welcome.savedOther;
  const entry = welcome.saved[item.type] as string | ((count: number) => string) | null;
  if (entry === null || entry === undefined) return welcome.savedOther;
  return typeof entry === "string" ? entry : entry(item.count ?? 1);
}

/** The whole "since" line, or null when there is nothing to show (the line is then left out). */
export function sinceLine(items: readonly SinceItem[]): string | null {
  const phrases = items
    .map(sinceText)
    .filter((p): p is string => p !== null)
    .slice(0, MAX_SINCE_PHRASES);
  return phrases.length ? `${welcome.sincePrefix} ${phrases.join(" · ")}` : null;
}

/** "3/8" style progress for a check chip. */
export function progressText(progress: { have: number; need: number }): string {
  return `${progress.have}/${progress.need}`;
}
