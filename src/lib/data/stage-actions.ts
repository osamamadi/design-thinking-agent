// POST /api/stage logic: confirm / dismiss the pending transition, or go back (one transaction).
// The research event of the action (stage_transition / transition_declined) is written in the
// same transaction. Framework-free so it runs against the in-memory store in tests.
import {
  applyTransition,
  canGoBack,
  validateTransition,
  type StageChange,
} from "@/lib/stage/transitions";
import type {
  EventValue,
  Project,
  StageActionBody,
  StageActionResult,
  StageId,
  StageInitiator,
} from "@/lib/types";
import { toProject } from "./convert";
import { eventIds, writeEvent } from "./events";
import { paths } from "./paths";
import type { DocData, DocStore } from "./store";
import { readWorkshopClosed } from "./workshops";

export interface StageActionInput {
  /** The caller (a member of the team); recorded as the event's author. */
  uid: string;
  body: StageActionBody;
  now: number;
}

export interface StageActionOutcome {
  result: StageActionResult;
  /** Why a request was refused (server log only). */
  detail?: string;
}

/** The research event of a decision (written with the caller as author). */
export type StageEvent =
  | { type: "stage_transition"; data: Record<string, EventValue> }
  | { type: "transition_declined"; data: { to: StageId } };

type Decision = { write: DocData | null; outcome: StageActionOutcome; event?: StageEvent };

const ok = (
  project: Pick<Project, "stage">,
  write: DocData | null,
  event?: StageEvent,
): Decision => ({
  write,
  outcome: { result: { ok: true, stage: project.stage } },
  event,
});

const transition = (project: Project, to: StageId, initiatedBy: StageInitiator): StageEvent => ({
  type: "stage_transition",
  data: {
    from: project.stage,
    to,
    initiatedBy,
    messagesInStage: project.messagesInStage,
    briefVersionId: project.brief?.versionId ?? "",
  },
});
const refuse = (detail: string, write: DocData | null = null): Decision => ({
  write,
  outcome: { result: { ok: false, code: "not_allowed" }, detail },
});
const change = (patch: StageChange): DocData => ({ ...patch });

/** Pure decision for one action against the current project. */
export function decideStageAction(project: Project, body: StageActionBody, now: number): Decision {
  switch (body.action) {
    case "dismiss":
      if (!project.pendingTransition) return ok(project, null);
      return ok(
        project,
        { pendingTransition: null },
        { type: "transition_declined", data: { to: project.pendingTransition.to } },
      );
    case "back": {
      if (!canGoBack(project, body.to)) return refuse(`cannot go back to ${body.to}`);
      return ok(
        { stage: body.to },
        change(applyTransition(project, body.to, "student", now)),
        transition(project, body.to, "student"),
      );
    }
    case "confirm": {
      const pending = project.pendingTransition;
      if (!pending) {
        // Idempotent: a repeated confirm after the move succeeded reports the current stage.
        const last = project.stageHistory.at(-1);
        if (last?.initiatedBy === "agent" && last.to === project.stage) {
          return ok(project, null);
        }
        return refuse("no pending transition");
      }
      const check = validateTransition(project, pending.to);
      if (!check.ok) {
        return refuse(`stale suggestion: ${check.reason}`, { pendingTransition: null });
      }
      return ok(
        { stage: pending.to },
        change(applyTransition(project, pending.to, "agent", now)),
        transition(project, pending.to, "agent"),
      );
    }
  }
}

export async function runStageAction(
  store: DocStore,
  input: StageActionInput,
): Promise<StageActionOutcome> {
  const ref = { projectId: input.body.projectId };
  const path = paths.project(ref);
  return store.transaction(async (tx) => {
    const data = await tx.get(path);
    if (!data) {
      return { result: { ok: false, code: "not_found" }, detail: "unknown project" };
    }
    const project = toProject(input.body.projectId, data);
    if (!project.memberIds.includes(input.uid)) {
      return { result: { ok: false, code: "forbidden" }, detail: "not a member of the team" };
    }
    // Checked in THIS transaction (team copy and workshop doc), so a close that lands while the
    // request is in flight conflicts with the stage write instead of slipping through.
    if (await readWorkshopClosed(tx, project)) {
      return { result: { ok: false, code: "workshop_closed" }, detail: "the workshop is closed" };
    }
    const decision = decideStageAction(project, input.body, input.now);
    if (decision.write) tx.set(path, decision.write, { merge: true });
    if (decision.event) {
      writeEvent(tx, ref, eventIds.auto(), {
        ...decision.event,
        at: input.now,
        authorUid: input.uid,
      });
    }
    return decision.outcome;
  });
}
