// Student-flow logic behind POST /api/consent, /api/workshop/join, /api/team and GET /api/rooms
// (server only, framework-free: runs against the in-memory store in tests). The caller comes
// from resolveCaller; an admin never uses the join/team flow (`forbidden`).
// Wrong tries are throttled per student (src/lib/data/throttle.ts): the workshop join code
// under `workshop_{uid}` (here), room passwords under `room_{workshopId}_{uid}` (teams.ts).
// Passwords and hashes never appear in a result.
import type { Caller } from "@/lib/auth/session";
import { JOIN_CODE_LENGTH, parseCode, type RandomInt } from "@/lib/data/codes";
import type { PasswordHasher } from "@/lib/data/password";
import { createRoomPasswords } from "@/lib/data/room-secrets";
import { getRoomList } from "@/lib/data/rooms";
import type { DocStore } from "@/lib/data/store";
import { createTeamMembership } from "@/lib/data/team-membership";
import { createTeamRepository, type TeamResult } from "@/lib/data/teams";
import { throttled, throttleKeys } from "@/lib/data/throttle";
import { createUserRepository } from "@/lib/data/users";
import { createWorkshopRepository, ensureDefaultWorkshop } from "@/lib/data/workshops";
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
  /** Tests only: deterministic codes / ids, a counting password hasher. */
  random?: RandomInt;
  newId?: () => string;
  hasher?: PasswordHasher;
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

/**
 * POST /api/session for a student (also an admin viewing as a student): makes sure the default
 * workshop exists and points `activeWorkshop` at it, ALWAYS, also when the old value is a test
 * workshop. Every server lookup of "my team" (rooms, team actions, questionnaire) goes through
 * `activeWorkshop`, so a leftover room in an old workshop is never picked. Real admins: untouched.
 */
export async function enterDefaultWorkshop(
  deps: FlowDeps,
  caller: Caller,
): Promise<{ id: string; name: string } | null> {
  if (caller.role !== "student") return null;
  const now = (deps.now ?? Date.now)();
  const workshop = await ensureDefaultWorkshop(deps.store, now);
  const active = { id: workshop.id, name: workshop.name };
  await createUserRepository(deps.store).setActiveWorkshop(caller.uid, active);
  return active;
}

/** DISABLED (docs/DISABLED-FEATURES.md): kept for when join codes return; no route calls it. */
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

const teamPayload = (team: Team) => ({ teamId: team.id, projectId: team.projectId });

function teamAnswer(result: TeamResult): TeamActionResult {
  if (result.ok) return { ok: true, ...teamPayload(result.team) };
  return result.code === "too_many_attempts" ? locked(result.retryAfterSec) : fail(result.code);
}

export async function runTeamAction(
  deps: FlowDeps,
  caller: Caller,
  body: TeamActionBody,
): Promise<TeamActionResult> {
  const active = await activeWorkshopOf(deps, caller);
  if ("code" in active) return fail(active.code);
  const { workshopId } = active;
  const now = (deps.now ?? Date.now)();
  const teams = createTeamRepository(deps.store, { newId: deps.newId, hasher: deps.hasher });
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

  if (body.action === "set_password") {
    const result = await createRoomPasswords(deps.store, deps.hasher).setForMember({
      workshopId,
      uid: caller.uid,
      password: body.password,
      now,
    });
    return result.ok ? { ok: true, ...teamPayload(result.team) } : fail(result.code);
  }

  const { password } = body;
  return teamAnswer(
    body.action === "create"
      ? await teams.create({ workshopId, name: body.name, password, member, now })
      : await teams.join({ workshopId, teamId: body.teamId, password, member, now }),
  );
}

/** GET /api/rooms: the room list of the caller's active workshop (one summary doc read). */
export async function listRooms(deps: FlowDeps, caller: Caller): Promise<RoomsResult> {
  const active = await activeWorkshopOf(deps, caller);
  if ("code" in active) return fail(active.code);
  const list = await getRoomList(deps.store, active.workshopId, (deps.now ?? Date.now)());
  return { ok: true, rooms: list.rooms, updatedAt: list.updatedAt };
}
