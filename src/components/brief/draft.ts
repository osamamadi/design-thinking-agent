// Pure helpers for the brief form: counting like the server, and merging a teammate's newer
// version into an open draft without touching what the user edited (docs/phase-5-contract.md, UI).
import { messageLength } from "@/lib/chat/validate";
import { BRIEF_FIELDS, type Brief, type BriefContent, type BriefField } from "@/lib/types";

/** Every part of the form that can differ between two versions. */
export type BriefKey = BriefField | "source";
export const BRIEF_KEYS: readonly BriefKey[] = [...BRIEF_FIELDS, "source"];

export const EMPTY_CONTENT: BriefContent = {
  customer: "",
  stakeholders: "",
  problems: "",
  findings: "",
  unknowns: "",
  notes: "",
  source: "none",
};

export function contentOf(brief: Brief | null): BriefContent {
  if (!brief) return EMPTY_CONTENT;
  const { source } = brief;
  const out = { ...EMPTY_CONTENT, source };
  for (const f of BRIEF_FIELDS) out[f] = brief[f];
  return out;
}

/** The server's cleaning (CRLF -> LF, trim; line breaks kept), so the form compares like it. */
export const clean = (text: string) => text.replace(/\r\n?/g, "\n").trim();

/** Code points of the trimmed fields, summed: the number the server checks against the limit. */
export function briefLength(content: BriefContent): number {
  return BRIEF_FIELDS.reduce((sum, f) => sum + messageLength(clean(content[f])), 0);
}

export function isEmptyContent(content: BriefContent): boolean {
  return BRIEF_FIELDS.every((f) => clean(content[f]) === "");
}

function same(a: BriefContent, b: BriefContent, key: BriefKey): boolean {
  return key === "source" ? a.source === b.source : clean(a[key]) === clean(b[key]);
}

/** Keys whose (cleaned) values differ. */
export function changedKeys(a: BriefContent, b: BriefContent): BriefKey[] {
  return BRIEF_KEYS.filter((k) => !same(a, b, k));
}

/** The draft differs from the version it started from. */
export const isDirty = (draft: BriefContent, base: BriefContent) =>
  changedKeys(draft, base).length > 0;

/** The cleaned content that is sent to the server. */
export function cleanContent(content: BriefContent): BriefContent {
  const out: BriefContent = { ...content };
  for (const f of BRIEF_FIELDS) out[f] = clean(content[f]);
  return out;
}

export interface MergeResult {
  /** The draft after taking the newer version for every key the user did not edit. */
  draft: BriefContent;
  /** Keys the user edited AND the newer version also changed differently: compare them. */
  compare: BriefKey[];
  /** Keys only the newer version changed: filled in from it, and named on screen. */
  auto: BriefKey[];
}

/**
 * A teammate's newer version arrived (a refused save, or a save while this form is open).
 * Keys the user did not edit take the new value; edited keys stay as typed, and the ones where the
 * new version says something else are listed for a side-by-side choice. Nothing merges by itself.
 */
export function mergeIncoming(
  draft: BriefContent,
  base: BriefContent,
  incoming: BriefContent,
): MergeResult {
  const next: BriefContent = { ...draft };
  const compare: BriefKey[] = [];
  const auto: BriefKey[] = [];
  for (const key of BRIEF_KEYS) {
    const edited = !same(draft, base, key);
    if (!edited) {
      if (key === "source") next.source = incoming.source;
      else next[key] = incoming[key];
      if (!same(base, incoming, key)) auto.push(key);
    } else if (!same(base, incoming, key) && !same(draft, incoming, key)) {
      // Both changed it, differently. (Edited here but untouched there: the edit simply stays.)
      compare.push(key);
    }
  }
  return { draft: next, compare, auto };
}

export interface Restored extends MergeResult {
  /** The saved brief changed since the draft was stored (the merge ran). */
  moved: boolean;
}

/**
 * A draft found in storage when /brief opens. null = nothing worth restoring (it equals its base,
 * or what is saved now). If the saved brief moved on, the same merge as a teammate's save runs.
 */
export function restoreDraft(
  stored: { draft: BriefContent; base: BriefContent; baseVersionId: string | null },
  current: Brief | null,
): Restored | null {
  if (!isDirty(stored.draft, stored.base)) return null;
  const now = contentOf(current);
  if (!isDirty(stored.draft, now)) return null;
  if ((current?.versionId ?? null) === stored.baseVersionId)
    return { draft: stored.draft, compare: [], auto: [], moved: false };
  return { ...mergeIncoming(stored.draft, stored.base, now), moved: true };
}

/** Takes the newer version's value for one key. */
export function takeKey(draft: BriefContent, incoming: BriefContent, key: BriefKey): BriefContent {
  return key === "source"
    ? { ...draft, source: incoming.source }
    : { ...draft, [key]: incoming[key] };
}

/** Same rule as `BriefPointer.qualifies`: a real source and at least one quote or finding. */
export function qualifiesContent(content: BriefContent): boolean {
  return content.source !== "none" && clean(content.findings) !== "";
}

/**
 * For the admin team view only: `AdminTeamDetail` carries the brief but not the project's
 * pointer, so `qualifies` is derived from the saved brief with the pointer's rule.
 */
export const briefQualifies = (brief: Brief | null) => !!brief && qualifiesContent(brief);
