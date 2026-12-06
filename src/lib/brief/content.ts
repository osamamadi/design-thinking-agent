// Brief content rules shared by the server and the form (pure, docs/phase-5-contract.md):
// trimming, counting, qualifying and validating a POST /api/brief body.
import { isValidId } from "@/lib/ids";
import { isBlank } from "@/lib/wireframe/clean";
import {
  BRIEF_FIELDS,
  BRIEF_MAX_CHARS,
  BRIEF_SOURCES,
  type BriefContent,
  type BriefSaveInput,
  type BriefSource,
  type EvidenceSource,
  type RemovedContacts,
} from "@/lib/types";
import { removeContacts } from "./contacts";

/** A POST body larger than this (bytes of raw JSON) is refused before it is parsed. */
export const BRIEF_MAX_BODY_BYTES = 64 * 1024;

export const isBriefSource = (value: unknown): value is BriefSource =>
  (BRIEF_SOURCES as readonly unknown[]).includes(value);

/**
 * Trims the outside of a field and turns CRLF / CR line breaks into LF (inner breaks stay). A field
 * made only of spaces and invisible characters (zero-width space, direction marks, Hangul filler,
 * braille blank...) is empty: it never counts as a finding.
 */
export function normalizeField(value: string): string {
  const text = value.replace(/\r\n?/g, "\n").trim();
  return isBlank(text) ? "" : text;
}

export function normalizeContent(content: BriefContent): BriefContent {
  const out = { source: content.source } as BriefContent;
  for (const field of BRIEF_FIELDS) out[field] = normalizeField(content[field]);
  return out;
}

/** Code points of the text fields together (what the limit counts; the form counts the same). */
export function briefLength(content: Pick<BriefContent, (typeof BRIEF_FIELDS)[number]>): number {
  let total = 0;
  for (const field of BRIEF_FIELDS) total += Array.from(content[field]).length;
  return total;
}

/** Text fields that are not empty (invisible-only text is empty). */
export function filledFields(content: BriefContent): number {
  return BRIEF_FIELDS.filter((field) => normalizeField(content[field]) !== "").length;
}

export const isBriefEmpty = (content: BriefContent) => filledFields(content) === 0;
export const isBriefTooLong = (content: BriefContent) => briefLength(content) > BRIEF_MAX_CHARS;

/** A real source (interviews, observations, data) AND at least one quote or finding. */
export function briefQualifies(content: BriefContent): boolean {
  return content.source !== "none" && normalizeField(content.findings) !== "";
}

/** The evidence source a qualifying brief records (null for "none"). */
export function briefEvidenceSource(content: BriefContent): EvidenceSource | null {
  return content.source === "none" ? null : content.source;
}

export function sameContent(a: BriefContent, b: BriefContent): boolean {
  return a.source === b.source && BRIEF_FIELDS.every((field) => a[field] === b[field]);
}

/** Removes contact details from every text field and counts them. */
export function cleanContacts(content: BriefContent): {
  content: BriefContent;
  removed: RemovedContacts;
} {
  const out = { source: content.source } as BriefContent;
  const removed: RemovedContacts = { emails: 0, phones: 0 };
  for (const field of BRIEF_FIELDS) {
    const result = removeContacts(content[field]);
    out[field] = result.text;
    removed.emails += result.emails;
    removed.phones += result.phones;
  }
  return { content: out, removed };
}

function parseContent(value: unknown): BriefContent | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const allowed = new Set<string>([...BRIEF_FIELDS, "source"]);
  if (Object.keys(v).some((key) => !allowed.has(key))) return null;
  if (!isBriefSource(v.source)) return null;
  const out = { source: v.source } as BriefContent;
  for (const field of BRIEF_FIELDS) {
    const text = v[field];
    if (typeof text !== "string") return null;
    out[field] = text;
  }
  return out;
}

const BODY_KEYS = new Set(["projectId", "baseVersionId", "content", "pasted", "pastedLength"]);

/** POST /api/brief body: exactly these keys, the six text fields and a valid source. */
export function parseBriefSaveBody(
  value: unknown,
): { projectId: string; input: BriefSaveInput } | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).some((key) => !BODY_KEYS.has(key))) return null;
  if (!isValidId(v.projectId)) return null;
  if (v.baseVersionId !== null && !isValidId(v.baseVersionId)) return null;
  if (typeof v.pasted !== "boolean") return null;
  if (typeof v.pastedLength !== "number" || !Number.isFinite(v.pastedLength)) return null;
  const content = parseContent(v.content);
  if (!content) return null;
  return {
    projectId: v.projectId,
    input: {
      content,
      baseVersionId: v.baseVersionId,
      pasted: v.pasted,
      pastedLength: Math.max(0, Math.floor(v.pastedLength)),
    },
  };
}

export type BriefCheck =
  | { ok: true; content: BriefContent; removed: RemovedContacts }
  | { ok: false; code: "empty" | "too_long" };

/**
 * What the server will store, as the form sees it: trimmed (invisible-only fields empty) and with
 * contact details removed. The form's counter is `briefLength(storedContent(draft))`, the exact
 * number the server checks against BRIEF_MAX_CHARS.
 */
export function storedContent(content: BriefContent): BriefContent {
  return cleanContacts(normalizeContent(content)).content;
}

/** Trim, remove contact details, then the empty and length checks (contract order). */
export function prepareBriefContent(content: BriefContent): BriefCheck {
  const cleaned = cleanContacts(normalizeContent(content));
  if (isBriefEmpty(cleaned.content)) return { ok: false, code: "empty" };
  if (isBriefTooLong(cleaned.content)) return { ok: false, code: "too_long" };
  return { ok: true, ...cleaned };
}
