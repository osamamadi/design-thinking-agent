// Student-flow logic behind POST /api/consent, /api/workshop/join and /api/team (server only,
// framework-free: runs against the in-memory store in tests). The caller comes from
// resolveCaller; staff and admin never use the join/team flow (`forbidden`).
import type { Caller } from "@/lib/auth/session";
import { createTeamRepository } from "@/lib/data/teams";
import type { RandomInt } from "@/lib/data/codes";
import type { DocStore } from "@/lib/data/store";
import { createUserRepository } from "@/lib/data/users";
import { createWorkshopRepository } from "@/lib/data/workshops";
import type {
  ConsentResult,
  FlowErrorCode,
  JoinWorkshopResult,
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
  const workshop = await createWorkshopRepository(deps.store).findByJoinCode(body.joinCode);
  if (!workshop) return fail("not_found");
  if (workshop.status === "closed") return fail("workshop_closed");
  const active = { id: workshop.id, name: workshop.name };
  await createUserRepository(deps.store).setActiveWorkshop(caller.uid, active);
  return { ok: true, workshop: active };
}

export async function runTeamAction(
  deps: FlowDeps,
  caller: Caller,
  body: TeamActionBody,
): Promise<TeamActionResult> {
  if (caller.role !== "student") return fail("forbidden");
  const now = deps.now ?? Date.now;
  const user = await createUserRepository(deps.store).get(caller.uid);
  const workshopId = user?.activeWorkshop?.id;
  if (!workshopId) return fail("no_workshop");

  const teams = createTeamRepository(deps.store, { random: deps.random, newId: deps.newId });
  const member = { uid: caller.uid, name: caller.name, photoURL: caller.photoURL };

  if (body.action === "create") {
    const result = await teams.create({ workshopId, name: body.name, member, now: now() });
    return result.ok
      ? { ok: true, teamId: result.team.id, projectId: result.team.projectId }
      : fail(result.code);
  }

  // A team code of another workshop is a wrong code for this student's workshop.
  const target = await teams.findByCode(body.teamCode);
  if (!target || target.workshopId !== workshopId) return fail("not_found");
  const result = await teams.join({ teamCode: body.teamCode, member });
  return result.ok
    ? { ok: true, teamId: result.team.id, projectId: result.team.projectId }
    : fail(result.code);
}
