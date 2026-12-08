// Project Brief types (docs/phase-5-contract.md). Owned by the Team Lead: change only through them.
// Re-exported from "@/lib/types". All timestamps are epoch milliseconds.

export const BRIEF_SOURCES = ["interviews", "observations", "data", "none"] as const;
export type BriefSource = (typeof BRIEF_SOURCES)[number];

/** The free-text fields, in the order the form, the panel and the prompt show them. */
export const BRIEF_FIELDS = [
  "customer",
  "stakeholders",
  "problems",
  "findings",
  "unknowns",
  "notes",
] as const;
export type BriefField = (typeof BRIEF_FIELDS)[number];

/**
 * Limit for all text fields together, in code points, after trimming and contact removal.
 * Measured 2026-11-30: a full 4,000-character Hebrew brief with its prompt wrapper is about
 * 1,484 tokens in OpenAI's o200k_base (older cl100k_base: about 4,000). Gemini may differ.
 */
export const BRIEF_MAX_CHARS = 4000;

export type BriefContent = Record<BriefField, string> & { source: BriefSource };

/** One saved version. Stored server-only in `briefs/{projectId}` (current) and its `versions`. */
export interface Brief extends BriefContent {
  versionId: string;
  /** 1 for the first save, +1 for every later save. */
  versionNumber: number;
  savedAt: number;
  savedByUid: string;
  savedByName: string;
}

/** What the project document (readable by members) holds: no brief text. */
export interface BriefPointer {
  versionId: string;
  versionNumber: number;
  savedAt: number;
  /** Source is interviews, observations or data AND `findings` is not empty. */
  qualifies: boolean;
}

export interface BriefSaveInput {
  content: BriefContent;
  /** The version the user started editing from; null = there was no brief yet. */
  baseVersionId: string | null;
  /** Text was pasted into the form (research signal). */
  pasted: boolean;
  pastedLength: number;
}

/** How many contact details the server removed before saving. */
export interface RemovedContacts {
  emails: number;
  phones: number;
}

export type BriefErrorCode =
  | "unauthorized"
  | "forbidden" // not a member of this project's team
  | "not_found" // unknown project
  | "invalid_request"
  | "empty" // every text field is empty
  | "too_long" // more than BRIEF_MAX_CHARS
  | "workshop_closed" // 409: the admin closed the workshop; saving is refused, reading still works
  | "network"
  | "unknown";

export type BriefSaveResult =
  | { ok: true; brief: Brief; removed: RemovedContacts }
  /** A teammate saved first (HTTP 409). `current` is their saved version. */
  | { ok: false; code: "conflict"; current: Brief }
  | { ok: false; code: BriefErrorCode };

/** GET /api/brief?projectId= response. */
export type BriefGetResult = { ok: true; brief: Brief | null } | { ok: false; code: BriefErrorCode };

export interface UseBriefResult {
  status: "loading" | "ready" | "error";
  /** null = the team has no brief. */
  brief: Brief | null;
  refresh: () => void;
  /** Never throws. On success `brief` updates to the saved version. */
  save: (input: BriefSaveInput) => Promise<BriefSaveResult>;
}
