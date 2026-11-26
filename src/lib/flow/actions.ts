// Student-flow logic behind POST /api/consent, /api/workshop/join, /api/team and GET /api/rooms
// (server only, framework-free: runs against the in-memory store in tests). The caller comes
// from resolveCaller; an admin never uses the join/team flow (`forbidden`).
// Wrong codes are throttled per student (src/lib/data/throttle.ts): the workshop join code
// under `workshop_{uid}`, room codes under `room_{workshopId}_{uid}`.
import type { Caller } from "@/lib/auth/session";
import { JOIN_CODE_LENGTH, parseCode, type RandomInt } from "@/lib/data/codes";
import { getRoomList } from "@/lib/data/rooms";
import type { DocStore } from "@/lib/data/store";
import { createTeamMembership } from "@/lib/data/team-membership";
import { createTeamRepository, type TeamResult } from "@/lib/data/teams";
import { throttled, throttleKeys } from "@/lib/data/throttle";
import { createUserRepository } from "@/lib/data/users";
import { createWorkshopRepository } from "@/lib/data/workshops";
import type {
  ConsentResult,
  FlowErrorCode,
  JoinWorkshopResult,
  RoomsResult,
  Team,
  TeamActionBody,
  TeamActionResult,
} from "@/lib/types";

export interface FlowDeps {
  store: DocStore;
  now?: () => number;
  /** Tests only: deterministic codes / ids. */
  random?: RandomInt;
  newId?: () => string;
}

const fail = (code: FlowErrorCode) => ({ ok: false as const, code });
const locked = (retryAfterSec: number) => ({
  ok: false as const,
  code: "too_many_attempts" as const,
  retryAfterSec,
});

/** Consent can be given or withdrawn at any time, by any role. */
export async function saveConsent(
  deps: FlowDeps,
  caller: Caller,
  body: { agreed: boolean },
): Promise<ConsentResult> {
  const now = deps.now ?? Date.now;
  await createUserRepository(deps.store).setConsent(caller.uid, body.agreed, now());
  return { ok: true };
}

export async function joinWorkshop(
  deps: FlowDeps,
  caller: Caller,
  body: { joinCode: string },
): Promise<JoinWorkshopResult> {
  if (caller.role !== "student") return fail("forbidden");
  // Malformed codes are refused before the throttle (they are never counted).
  const code = parseCode(body.joinCode, JOIN_CODE_LENGTH);
  if (!code) return fail("invalid_request");
  const now = deps.now ?? Date.now;
  const outcome = await throttled(
    deps.store,
    throttleKeys.workshop(caller.uid),
    now(),
    () => createWorkshopRepository(deps.store).findByJoinCode(code),
    (workshop) => workshop === null,
  );
  if (outcome.locked) return locked(outcome.retryAfterSec);
  const workshop = outcome.result;
  if (!workshop) return fail("not_found");
  if (workshop.status === "closed") return fail("workshop_closed");
  const active = { id: workshop.id, name: workshop.name };
  await createUserRepository(deps.store).setActiveWorkshop(caller.uid, active);
  return { ok: true, workshop: active };
}

/** The caller's active workshop id, or the error the student flow answers instead. */
async function activeWorkshopOf(
  deps: FlowDeps,
  caller: Caller,
): Promise<{ workshopId: string } | { code: FlowErrorCode }> {
  if (caller.role !== "student") return { code: "forbidden" };
  const user = await createUserRepository(deps.store).get(caller.uid);
  const workshopId = user?.activeWorkshop?.id;
  return workshopId ? { workshopId } : { code: "no_workshop" };
}

const teamPayload = (team: Team) => ({
  teamId: team.id,
  projectId: team.projectId,
  teamCode: team.teamCode,
});

const isWrongCode = (result: TeamResult) =>
  !result.ok && (result.code === "wrong_code" || result.code === "not_found");

export async function runTeamAction(
  deps: FlowDeps,
  caller: Caller,
  body: TeamActionBody,
): Promise<TeamActionResult> {
  const active = await activeWorkshopOf(deps, caller);
  if ("code" in active) return fail(active.code);
  const { workshopId } = active;
  const now = (deps.now ?? Date.now)();
  const teams = createTeamRepository(deps.store, { random: deps.random, newId: deps.newId });
  const member = { uid: caller.uid, name: caller.name, photoURL: caller.photoURL };

  if (body.action === "leave") {
    const result = await createTeamMembership(deps.store).leave({
      workshopId,
      uid: caller.uid,
      now,
    });
    return result.ok
      ? { ok: true, ...teamPayload(result.team), deleted: result.deleted }
      : fail(result.code);
  }

  if (body.action === "create") {
    const result = await teams.create({ workshopId, name: body.name, member, now });
    return result.ok ? { ok: true, ...teamPayload(result.team) } : fail(result.code);
  }

  const outcome = await throttled(
    deps.store,
    throttleKeys.room(workshopId, caller.uid),
    now,
    () => teams.join({ workshopId, teamId: body.teamId, teamCode: body.teamCode, member, now }),
    isWrongCode,
  );
  if (outcome.locked) return locked(outcome.retryAfterSec);
  const result = outcome.result;
  return result.ok ? { ok: true, ...teamPayload(result.team) } : fail(result.code);
}

/** GET /api/rooms: the room list of the caller's active workshop (one summary doc read). */
export async function listRooms(deps: FlowDeps, caller: Caller): Promise<RoomsResult> {
  const active = await activeWorkshopOf(deps, caller);
  if ("code" in active) return fail(active.code);
  const list = await getRoomList(deps.store, active.workshopId, (deps.now ?? Date.now)());
  return { ok: true, rooms: list.rooms, updatedAt: list.updatedAt };
}
