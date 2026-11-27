// Test helper (imported only by *.test.ts): a workshop with teams, members, messages and events
// on the memory store, built through the real repositories. Every room gets WORLD_PASSWORD.
import type { PasswordHasher } from "@/lib/data/password";
import { writeEvent, type EventInput } from "@/lib/data/events";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { createMessageRepository } from "@/lib/data/messages";
import { paths } from "@/lib/data/paths";
import { createTeamRepository } from "@/lib/data/teams";
import { createUserRepository } from "@/lib/data/users";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { companionMessageId } from "@/lib/ids";
import type { Team, Workshop } from "@/lib/types";

/** The password of every room the world creates. */
export const WORLD_PASSWORD = "lions-2024";

/** A fast, NOT secure stand-in for scrypt (test worlds create many rooms). */
export const fakeHasher: PasswordHasher = {
  hash: async (password) => `fake$${password}`,
  verify: async (password, stored) => stored === `fake$${password}`,
};

export interface World {
  store: MemoryStore;
  workshop: Workshop;
  addStudent(uid: string, name: string, createdAt: number, agreed?: boolean | null): Promise<void>;
  setConsent(uid: string, agreed: boolean, at?: number): Promise<void>;
  team(name: string, creator: string, now: number, others?: string[]): Promise<Team>;
  /** A student message and (optionally) the companion reply 1 ms later. */
  say(team: Team, id: string, uid: string, text: string, at: number, reply?: string): Promise<void>;
  event(team: Team, id: string, input: EventInput): Promise<void>;
}

export async function createWorld(workshopName = "Spring Workshop"): Promise<World> {
  const store = createMemoryStore();
  let next = 0;
  const newId = () => `id${String(++next).padStart(3, "0")}`;
  const workshops = createWorkshopRepository(store, { newId });
  const teams = createTeamRepository(store, { newId, hasher: fakeHasher });
  const users = createUserRepository(store);
  const messages = createMessageRepository(store);
  const names = new Map<string, string>();
  const workshop = await workshops.create({ name: workshopName, createdBy: "admin", now: 50 });

  const member = (uid: string) => ({ uid, name: names.get(uid) ?? uid, photoURL: null });

  const world: World = {
    store,
    workshop,
    async addStudent(uid, name, createdAt, agreed = true) {
      names.set(uid, name);
      const seed = { displayName: name, email: `${uid}@school.example`, photoURL: null };
      await users.createWithRole(uid, seed, "student", createdAt);
      if (agreed !== null) await users.setConsent(uid, agreed, 1_700_000_000_000);
    },
    setConsent: (uid, agreed, at = 1_700_000_000_000) => users.setConsent(uid, agreed, at),
    async team(name, creator, now, others = []) {
      const created = await teams.create({
        workshopId: workshop.id,
        name,
        password: WORLD_PASSWORD,
        member: member(creator),
        now,
      });
      if (!created.ok) throw new Error(created.code);
      let team = created.team;
      for (const uid of others) {
        const joined = await teams.join({
          workshopId: workshop.id,
          teamId: team.id,
          password: WORLD_PASSWORD,
          member: member(uid),
          now,
        });
        if (!joined.ok) throw new Error(joined.code);
        team = joined.team;
      }
      return team;
    },
    async say(team, id, uid, text, at, reply) {
      const ref = { projectId: team.projectId };
      await messages.upsertStudent(ref, {
        id,
        text,
        now: at,
        authorUid: uid,
        authorName: names.get(uid) ?? "",
      });
      if (reply !== undefined) {
        await messages.saveCompanion(ref, {
          id: companionMessageId(id),
          text: reply,
          status: "complete",
          now: at + 1,
        });
      }
    },
    async event(team, id, input) {
      await store.transaction(async (tx) =>
        writeEvent(tx, { projectId: team.projectId }, id, input),
      );
    },
  };
  return world;
}

export const projectPath = (team: Team) => paths.project({ projectId: team.projectId });
