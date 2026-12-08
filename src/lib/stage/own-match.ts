// Shared helpers for the Prototype and Test guards (pure): find the student message a saved text
// comes from, give items stable server ids, and check that a stakeholder is one the team named.
import type { Artifacts, SimulatedReaction } from "@/lib/types";
import { isOwnWords } from "./student-input";
import { coverage, firstName, MATCH_THRESHOLD, type StudentText } from "./text-match";

export interface OwnMatch {
  /** First name of the student whose message holds the text (never from the model). */
  authorName?: string;
}

/**
 * The best of the last `window` student messages (own words only) that holds `text`: at least
 * `threshold` of its content words are in that ONE message. Null when none does.
 */
export function findOwnMessage(
  text: string,
  messages: readonly StudentText[],
  window: number,
  threshold: number,
): OwnMatch | null {
  const start = Math.max(0, messages.length - window);
  let best: { index: number; score: number } | null = null;
  for (let i = start; i < messages.length; i++) {
    if (!isOwnWords(messages[i].text)) continue;
    const score = coverage(text, messages[i].text);
    if (score >= threshold && (!best || score >= best.score)) best = { index: i, score };
  }
  if (!best) return null;
  const authorName = firstName(messages[best.index].authorName);
  return authorName ? { authorName } : {};
}

/** Next stable id: prefix + (highest number so far + 1), e.g. "q3". */
export function nextItemId(prefix: string, items: readonly { id: string }[]): string {
  const pattern = new RegExp(`^${prefix}(\\d+)$`, "u");
  let max = 0;
  for (const item of items) {
    const n = Number(pattern.exec(item.id)?.[1] ?? 0);
    if (n > max) max = n;
  }
  return `${prefix}${max + 1}`;
}

/** Share of a stakeholder's words that must appear in a source naming it. */
export const STAKEHOLDER_MATCH = 0.6;
/** Student messages searched for a stakeholder name. */
export const STAKEHOLDER_WINDOW = 6;

/**
 * The stakeholder is one the team already named: the problem's stakeholder, a value's
 * stakeholder, the brief (customer or stakeholders), or one of its last 6 own messages.
 */
export function isKnownStakeholder(
  name: string,
  artifacts: Pick<Artifacts, "problem" | "values">,
  briefStakeholders: string,
  messages: readonly StudentText[],
): boolean {
  const saved = [
    artifacts.problem?.stakeholder ?? "",
    ...(artifacts.values?.items ?? []).map((v) => v.stakeholder),
    briefStakeholders,
  ].filter((s) => s.trim());
  if (saved.some((source) => coverage(name, source) >= STAKEHOLDER_MATCH)) return true;
  return findOwnMessage(name, messages, STAKEHOLDER_WINDOW, STAKEHOLDER_MATCH) !== null;
}

/** Share of a text's content words found in one saved simulated reaction: "mostly" that reaction. */
export const SIMULATION_COPY_SHARE = MATCH_THRESHOLD;
/** ...and the text must also hold at least this share of that reaction's content words. */
export const SIMULATION_COPY_REVERSE_SHARE = 0.5;

/**
 * The saved simulated reaction the text copies, or null. Copied = most of the text's content
 * words are in that ONE reaction AND the text holds a good part of the reaction, so a real quote
 * that shares a few words with it ("the button", "the hour") is not a copy. Hebrew, Arabic and
 * English through the shared word matching (prefixes, final letters, small endings).
 */
export function copiedSimulation(
  text: string,
  simulations: readonly SimulatedReaction[],
): SimulatedReaction | null {
  for (const s of simulations) {
    if (
      coverage(text, s.reaction) >= SIMULATION_COPY_SHARE &&
      coverage(s.reaction, text) >= SIMULATION_COPY_REVERSE_SHARE
    ) {
      return s;
    }
  }
  return null;
}
