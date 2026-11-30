// Raw brief documents -> domain types (docs/phase-5-contract.md). Tolerant like convert.ts.
import { isBriefSource } from "@/lib/brief/content";
import { BRIEF_FIELDS, type Brief, type BriefContent, type BriefPointer } from "@/lib/types";
import { isRecord, num, str, toMillis } from "./convert";
import type { DocData } from "./store";

/** `projects/{id}.brief`: null when missing or malformed (older projects have no field). */
export function toBriefPointer(value: unknown): BriefPointer | null {
  if (!isRecord(value) || typeof value.versionId !== "string" || !value.versionId) return null;
  return {
    versionId: value.versionId,
    versionNumber: num(value.versionNumber),
    savedAt: toMillis(value.savedAt),
    qualifies: value.qualifies === true,
  };
}

/** `briefs/{id}` or one of its versions; null when it has no version id. */
export function toBrief(data: DocData | null): Brief | null {
  if (!data || typeof data.versionId !== "string" || !data.versionId) return null;
  const content = { source: isBriefSource(data.source) ? data.source : "none" } as BriefContent;
  for (const field of BRIEF_FIELDS) content[field] = str(data[field]);
  return {
    ...content,
    versionId: data.versionId,
    versionNumber: num(data.versionNumber),
    savedAt: toMillis(data.savedAt),
    savedByUid: str(data.savedByUid),
    savedByName: str(data.savedByName),
  };
}

/** The stored shape of a brief version (also the current doc). */
export function briefDoc(brief: Brief): DocData {
  const doc: DocData = {
    versionId: brief.versionId,
    versionNumber: brief.versionNumber,
    savedAt: brief.savedAt,
    savedByUid: brief.savedByUid,
    savedByName: brief.savedByName,
    source: brief.source,
  };
  for (const field of BRIEF_FIELDS) doc[field] = brief[field];
  return doc;
}

export function briefPointerDoc(pointer: BriefPointer): DocData {
  return { ...pointer };
}
