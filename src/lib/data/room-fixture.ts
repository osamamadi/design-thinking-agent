// Test helper (imported only by *.test.ts): workshops + rooms on the memory store with a
// counting password hasher (fast fake by default, real scrypt on request).
import type { TeamMember } from "@/lib/types";
import { createMemoryStore } from "./memory-store";
import { type PasswordHasher, scryptHasher } from "./password";
import { paths } from "./paths";
import { createProjectRepository } from "./projects";
import { createRoomPasswords } from "./room-secrets";
import { toRoomList } from "./rooms";
import { createTeamRepository, type JoinTeamInput } from "./teams";
import { createWorkshopRepository } from "./workshops";

export const PASSWORD = "Lions-42";

export const member = (n: number): TeamMember => ({
  uid: `u${n}`,
  name: `Student${n} Family`,
  photoURL: null,
});

/** Counts every hash / verify call (to prove that some paths never hash). */
export function countingHasher(inner: PasswordHasher) {
  const calls = { hash: 0, verify: 0 };
  const hasher: PasswordHasher = {
    hash: (password) => {
      calls.hash++;
      return inner.hash(password);
    },
    verify: (password, stored) => {
      calls.verify++;
      return inner.verify(password, stored);
    },
  };
  return { hasher, calls };
}

/** Fast, NOT secure: keeps the scrypt$ shape so leak scans still find it. */
export const fakeScrypt: PasswordHasher = {
  hash: async (password) => `scrypt$1$1$1$${Buffer.from(password).toString("base64")}$x`,
  verify: async (password, stored) =>
    stored === `scrypt$1$1$1$${Buffer.from(password).toString("base64")}$x`,
};

/** Deterministic ids and a scripted random source for join codes. */
export function setupRooms(options: { real?: boolean; randomValues?: number[] } = {}) {
  const store = createMemoryStore();
  const randomValues = options.randomValues ?? [];
  let next = 0;
  let draw = 0;
  const newId = () => `id${++next}`;
  const random = (max: number) =>
    draw < randomValues.length ? randomValues[draw++] : (draw++ * 7) % max;
  const { hasher, calls } = countingHasher(options.real ? scryptHasher : fakeScrypt);
  return {
    store,
    calls,
    hasher,
    workshops: createWorkshopRepository(store, { newId, random }),
    teams: createTeamRepository(store, { newId, hasher }),
    passwords: createRoomPasswords(store, hasher),
    projects: createProjectRepository(store),
    rooms: (workshopId: string) => {
      const data = store.dump()[paths.roomSummary(workshopId)];
      return data ? toRoomList(data) : null;
    },
  };
}
export type RoomsCtx = ReturnType<typeof setupRooms>;

export async function workshopIn(ctx: RoomsCtx, name = "Spring") {
  return ctx.workshops.create({ name, createdBy: "admin", now: 100 });
}

export async function teamIn(
  ctx: RoomsCtx,
  workshopId: string,
  creator = member(1),
  name = "Lions",
  password = PASSWORD,
) {
  const result = await ctx.teams.create({ workshopId, name, password, member: creator, now: 200 });
  if (!result.ok) throw new Error(result.code);
  return result.team;
}

export const joinInput = (
  team: { id: string; workshopId: string },
  n: number,
  over: Partial<JoinTeamInput> = {},
): JoinTeamInput => ({
  workshopId: team.workshopId,
  teamId: team.id,
  password: PASSWORD,
  member: member(n),
  now: 300,
  ...over,
});
