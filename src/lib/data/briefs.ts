// Project brief storage (server only, docs/phase-5-contract.md). `briefs/{projectId}` holds the
// current version and `briefs/{projectId}/versions/{versionId}` every saved one; browsers can
// read neither (firestore.rules). A save writes the version, the current doc, the project pointer,
// the evidence and the `brief_saved` event in ONE transaction. Framework-free (memory-store tests).
import {
  briefEvidenceSource,
  briefLength,
  briefQualifies,
  filledFields,
  prepareBriefContent,
  sameContent,
} from "@/lib/brief/content";
import { newId } from "@/lib/ids";
import type {
  Brief,
  BriefContent,
  BriefPointer,
  BriefSaveInput,
  BriefSaveResult,
  EvidenceRecord,
  Project,
} from "@/lib/types";
import { toProject } from "./convert";
import { toTeam } from "./convert-team";
import { briefDoc, briefPointerDoc, toBrief } from "./convert-brief";
import { eventIds, writeEvent } from "./events";
import { paths, type ProjectRef } from "./paths";
import type { DocData, DocStore } from "./store";

export interface SaveBriefRequest {
  ref: ProjectRef;
  uid: string;
  /** The saver's display name (shown to teammates, never exported). */
  name: string;
  input: BriefSaveInput;
  now: number;
}

export interface BriefRepository {
  /** The current brief, or null when the team has none. */
  current(ref: ProjectRef): Promise<Brief | null>;
  /** One saved version (immutable), or null. */
  version(ref: ProjectRef, versionId: string): Promise<Brief | null>;
}

export function createBriefRepository(store: DocStore): BriefRepository {
  return {
    async current(ref) {
      return toBrief(await store.get(paths.brief(ref)));
    },
    async version(ref, versionId) {
      return toBrief(await store.get(paths.briefVersion(ref, versionId)));
    },
  };
}

export const pointerOf = (brief: Brief): BriefPointer => ({
  versionId: brief.versionId,
  versionNumber: brief.versionNumber,
  savedAt: brief.savedAt,
  qualifies: briefQualifies(brief),
});

/**
 * The project's evidence after a save: undefined = unchanged. Chat evidence is never touched;
 * a qualifying brief sets brief evidence; a brief that stops qualifying clears brief evidence.
 */
export function evidenceAfterSave(
  current: EvidenceRecord | null,
  content: BriefContent,
  now: number,
): EvidenceRecord | null | undefined {
  const fromBrief = current?.origin === "brief";
  if (current && !fromBrief) return undefined;
  const source = briefQualifies(content) ? briefEvidenceSource(content) : null;
  if (source) return { source, recordedAt: now, origin: "brief" };
  return fromBrief ? null : undefined;
}

/** GET /api/brief: members only; membership is checked before the brief is read. */
export async function readBriefForMember(
  store: DocStore,
  ref: ProjectRef,
  uid: string,
): Promise<{ ok: true; brief: Brief | null } | { ok: false; code: "not_found" | "forbidden" }> {
  const data = await store.get(paths.project(ref));
  if (!data) return { ok: false, code: "not_found" };
  if (!toProject(ref.projectId, data).memberIds.includes(uid)) {
    return { ok: false, code: "forbidden" };
  }
  return { ok: true, brief: await createBriefRepository(store).current(ref) };
}

/**
 * A save refused because the admin closed the workshop (HTTP 409). Not in `BriefErrorCode` yet
 * (a Team Lead type): the client reads it as an unknown error until the type and its Hebrew text exist.
 */
export type BriefSaveOutcome = BriefSaveResult | { ok: false; code: "workshop_closed" };

/**
 * POST /api/brief after the body shape was checked: trim, remove contacts, `empty`, `too_long`,
 * then (in the transaction) membership, a closed workshop and the version check. Saving the same content as the
 * current version creates nothing and answers ok, even with a stale base (a retry or double click).
 */
export async function saveBrief(
  store: DocStore,
  request: SaveBriefRequest,
): Promise<BriefSaveOutcome> {
  const prepared = prepareBriefContent(request.input.content);
  if (!prepared.ok) return { ok: false, code: prepared.code };
  const { content, removed } = prepared;
  const { ref, now } = request;

  return store.transaction(async (tx): Promise<BriefSaveOutcome> => {
    const projectData = await tx.get(paths.project(ref));
    if (!projectData) return { ok: false, code: "not_found" };
    const project = toProject(ref.projectId, projectData);
    if (!project.memberIds.includes(request.uid)) return { ok: false, code: "forbidden" };
    const teamData = project.teamId ? await tx.get(paths.team(project.teamId)) : null;
    if (teamData && toTeam(project.teamId, teamData).workshopClosed === true) {
      return { ok: false, code: "workshop_closed" };
    }

    const current = toBrief(await tx.get(paths.brief(ref)));
    if (current && sameContent(current, content)) return { ok: true, brief: current, removed };
    if (current && current.versionId !== request.input.baseVersionId) {
      return { ok: false, code: "conflict", current };
    }

    const brief: Brief = {
      ...content,
      versionId: newId(),
      versionNumber: (current?.versionNumber ?? 0) + 1,
      savedAt: now,
      savedByUid: request.uid,
      savedByName: request.name,
    };
    const pointer = pointerOf(brief);
    tx.set(paths.briefVersion(ref, brief.versionId), briefDoc(brief));
    tx.set(paths.brief(ref), briefDoc(brief));
    const projectUpdate: DocData = { brief: briefPointerDoc(pointer) };
    const evidence = evidenceAfterSave(project.evidence, content, now);
    if (evidence !== undefined) projectUpdate.evidence = evidence;
    tx.set(paths.project(ref), projectUpdate, { merge: true });
    writeEvent(tx, ref, eventIds.auto(), {
      type: "brief_saved",
      at: now,
      authorUid: request.uid,
      data: briefSavedData(project, brief, request.input, removed),
    });
    return { ok: true, brief, removed };
  });
}

function briefSavedData(
  project: Project,
  brief: Brief,
  input: BriefSaveInput,
  removed: { emails: number; phones: number },
) {
  const chars = briefLength(brief);
  return {
    briefVersionId: brief.versionId,
    versionNumber: brief.versionNumber,
    source: brief.source,
    qualifies: briefQualifies(brief),
    filledFields: filledFields(brief),
    chars,
    pasted: input.pasted,
    pastedLength: input.pasted ? Math.min(chars, Math.max(0, input.pastedLength)) : 0,
    removedEmails: removed.emails,
    removedPhones: removed.phones,
    stage: project.stage,
  };
}
