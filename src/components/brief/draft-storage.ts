// The unsaved brief draft, kept in sessionStorage so nothing typed is lost to Back, a reload or a
// crash. Per project AND user (a shared computer never shows one student's draft to another).
// Every storage call is guarded: blocked or corrupt storage just means "no saved draft".
import { BRIEF_FIELDS, BRIEF_SOURCES, type BriefContent, type BriefSource } from "@/lib/types";
import { BRIEF_KEYS, type BriefKey } from "./draft";

export interface StoredDraft {
  draft: BriefContent;
  /** The saved content the draft started from, for the merge if the brief moved on since. */
  base: BriefContent;
  /** null = there was no brief yet. */
  baseVersionId: string | null;
  /** Comparisons still waiting for "take theirs" / "keep mine" (never dropped by a reload). */
  compare?: BriefKey[];
  /** Characters pasted into this draft so far (research signal, sent with the save). */
  pasted?: number;
}

const PREFIX = "dta.briefDraft";

export function draftKey(projectId: string, uid: string): string | null {
  return projectId && uid ? `${PREFIX}.${projectId}.${uid}` : null;
}

function asContent(value: unknown): BriefContent | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!BRIEF_SOURCES.includes(v.source as BriefSource)) return null;
  const out = { source: v.source as BriefSource } as BriefContent;
  for (const f of BRIEF_FIELDS) {
    if (typeof v[f] !== "string") return null;
    out[f] = v[f];
  }
  return out;
}

/** Strict parse: anything unexpected is treated as no draft. */
export function parseStoredDraft(raw: string | null): Required<StoredDraft> | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  const draft = asContent(v.draft);
  const base = asContent(v.base);
  const id = v.baseVersionId;
  if (!draft || !base || (id !== null && typeof id !== "string")) return null;
  // Drafts stored before these fields existed have none: no open comparison, nothing pasted.
  const compare = Array.isArray(v.compare)
    ? BRIEF_KEYS.filter((key) => (v.compare as unknown[]).includes(key))
    : [];
  const pasted =
    typeof v.pasted === "number" && Number.isFinite(v.pasted) && v.pasted > 0
      ? Math.floor(v.pasted)
      : 0;
  return { draft, base, baseVersionId: id, compare, pasted };
}

export function readDraft(key: string | null): Required<StoredDraft> | null {
  if (!key || typeof window === "undefined") return null;
  try {
    return parseStoredDraft(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

export function writeDraft(key: string | null, value: StoredDraft): void {
  if (!key) return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Full or blocked storage: the leave warning still protects the text.
  }
}

export function clearDraft(key: string | null): void {
  if (!key) return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}
