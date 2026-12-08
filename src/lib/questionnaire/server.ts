// The reflection questionnaire, server side (docs/must-list-contract.md A3). Framework-free:
// tested on the memory store. Answers are stored server-only at
// `questionnaires/{workshopId}_{uid}` (firestore.rules: no browser access), overwritten on a
// resubmit, with a `questionnaire_submitted` event on the team's project. Voluntary: nothing in
// the app requires it (a student may skip it entirely; nothing is sent then), and it works in any
// workshop state (also after the workshop was closed). A submission must answer EVERY item.
import type { Caller } from "@/lib/auth/session";
import { toMillis } from "@/lib/data/convert";
import { eventIds, writeEvent } from "@/lib/data/events";
import type { DocData, DocStore } from "@/lib/data/store";
import { createTeamRepository } from "@/lib/data/teams";
import { createUserRepository } from "@/lib/data/users";
import {
  QUESTIONNAIRE_ANSWERS,
  type QuestionnaireAnswer,
  type QuestionnaireBody,
  type QuestionnaireDefinition,
  type QuestionnaireErrorCode,
  type QuestionnaireResult,
  type QuestionnaireState,
  type Team,
} from "@/lib/types";
import { QUESTIONNAIRE } from "./items";

export const QUESTIONNAIRE_ERROR_STATUS: Record<QuestionnaireErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_available: 404,
  no_team: 409,
  unknown: 500,
};

/** A POST body larger than this (bytes of raw JSON) is refused before it is parsed. */
export const QUESTIONNAIRE_MAX_BODY_BYTES = 16 * 1024;

export const QUESTIONNAIRES = "questionnaires";
export const questionnairePath = (workshopId: string, uid: string) =>
  `${QUESTIONNAIRES}/${workshopId}_${uid}`;

/**
 * The placeholder (`verified: false`) is never served in production: there the questionnaire is
 * "not available" until the owner's exact items are in. In development and tests it is served.
 */
export function isQuestionnaireAvailable(
  definition: QuestionnaireDefinition = QUESTIONNAIRE,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return definition.verified || nodeEnv !== "production";
}

const isAnswer = (value: unknown): value is QuestionnaireAnswer =>
  (QUESTIONNAIRE_ANSWERS as readonly unknown[]).includes(value);

/** Only known item ids with "agree" / "disagree" (unknown ids dropped). */
export function knownAnswers(
  value: unknown,
  definition: QuestionnaireDefinition,
): Record<string, QuestionnaireAnswer> {
  const out: Record<string, QuestionnaireAnswer> = {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) return out;
  const v = value as Record<string, unknown>;
  for (const item of definition.items) {
    const answer = v[item.id];
    if (Object.hasOwn(v, item.id) && isAnswer(answer)) out[item.id] = answer;
  }
  return out;
}

/** True when `answers` answers EVERY item of the definition (and nothing else). */
export function isComplete(
  answers: Record<string, QuestionnaireAnswer>,
  definition: QuestionnaireDefinition,
): boolean {
  return (
    Object.keys(answers).length === definition.items.length &&
    definition.items.every((item) => isAnswer(answers[item.id]))
  );
}

/**
 * POST /api/questionnaire `{ answers }`: exactly that key, EVERY item of the definition answered,
 * only known item ids, only "agree" / "disagree". Anything else is null (invalid_request).
 */
export function parseQuestionnaireBody(
  value: unknown,
  definition: QuestionnaireDefinition = QUESTIONNAIRE,
): QuestionnaireBody | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).length !== 1 || !Object.hasOwn(v, "answers")) return null;
  const answers = v.answers;
  if (typeof answers !== "object" || answers === null || Array.isArray(answers)) return null;
  const entries = Object.entries(answers);
  if (entries.length !== definition.items.length) return null;
  const known = new Set(definition.items.map((item) => item.id));
  if (entries.some(([id, answer]) => !known.has(id) || !isAnswer(answer))) return null;
  const parsed = knownAnswers(answers, definition);
  return isComplete(parsed, definition) ? { answers: parsed } : null;
}

/** The caller's team in their active workshop, or null. */
export async function studentTeam(store: DocStore, uid: string): Promise<Team | null> {
  const user = await createUserRepository(store).get(uid);
  const workshopId = user?.activeWorkshop?.id;
  if (!workshopId) return null;
  const teams = await createTeamRepository(store).listForUser(uid);
  return teams.find((team) => team.workshopId === workshopId) ?? null;
}

type Who = Pick<Caller, "uid" | "role">;
interface Options {
  definition?: QuestionnaireDefinition;
  nodeEnv?: string;
}

const fail = (code: QuestionnaireErrorCode) => ({ ok: false as const, code });

/** GET /api/questionnaire: the caller's own answers (empty = none yet) and whether it is available. */
export async function readQuestionnaire(
  store: DocStore,
  caller: Who,
  options: Options = {},
): Promise<QuestionnaireState> {
  const definition = options.definition ?? QUESTIONNAIRE;
  if (caller.role !== "student") return fail("forbidden");
  if (!isQuestionnaireAvailable(definition, options.nodeEnv)) {
    return { ok: true, available: false, answers: {}, submittedAt: null };
  }
  const team = await studentTeam(store, caller.uid);
  if (!team) return fail("no_team");
  const data = await store.get(questionnairePath(team.workshopId, caller.uid));
  return {
    ok: true,
    available: true,
    answers: knownAnswers(data?.answers, definition),
    submittedAt: data ? toMillis(data.submittedAt) || null : null,
  };
}

/**
 * POST /api/questionnaire after the body shape was checked by the route (`body` null =
 * invalid_request). Student role, available, in a team; then the answers doc and the event in
 * one transaction.
 */
export async function submitQuestionnaire(
  store: DocStore,
  caller: Who,
  body: QuestionnaireBody | null,
  now: number,
  options: Options = {},
): Promise<QuestionnaireResult<{ submittedAt: number }>> {
  const definition = options.definition ?? QUESTIONNAIRE;
  if (caller.role !== "student") return fail("forbidden");
  if (!isQuestionnaireAvailable(definition, options.nodeEnv)) return fail("not_available");
  if (!body) return fail("invalid_request");
  const team = await studentTeam(store, caller.uid);
  if (!team) return fail("no_team");
  const answers = knownAnswers(body.answers, definition);
  // A partial (or stale) set is refused here too, not only in the route's body parser.
  if (!isComplete(answers, definition)) return fail("invalid_request");
  const answered = Object.keys(answers).length;

  const doc: DocData = {
    workshopId: team.workshopId,
    uid: caller.uid,
    teamId: team.id,
    answers,
    submittedAt: now,
    source: definition.source,
  };
  await store.transaction(async (tx) => {
    tx.set(questionnairePath(team.workshopId, caller.uid), doc);
    if (team.projectId) {
      writeEvent(tx, { projectId: team.projectId }, eventIds.auto(), {
        type: "questionnaire_submitted",
        at: now,
        authorUid: caller.uid,
        data: { answered },
      });
    }
  });
  return { ok: true, submittedAt: now };
}

/** One stored questionnaire, as the export reads it. */
export interface StoredQuestionnaire {
  uid: string;
  teamId: string;
  answers: Record<string, QuestionnaireAnswer>;
  submittedAt: number;
}

/** Every questionnaire of a workshop (export; admin only through the export route). */
export async function listWorkshopQuestionnaires(
  store: DocStore,
  workshopId: string,
): Promise<StoredQuestionnaire[]> {
  const rows = await store.list(QUESTIONNAIRES, {
    where: [{ field: "workshopId", op: "==", value: workshopId }],
  });
  return rows.flatMap((row) => {
    const d = row.data;
    if (typeof d.uid !== "string" || typeof d.teamId !== "string") return [];
    const answers: Record<string, QuestionnaireAnswer> = {};
    if (typeof d.answers === "object" && d.answers !== null && !Array.isArray(d.answers)) {
      for (const [id, answer] of Object.entries(d.answers)) if (isAnswer(answer)) answers[id] = answer;
    }
    return [{ uid: d.uid, teamId: d.teamId, answers, submittedAt: toMillis(d.submittedAt) }];
  });
}
