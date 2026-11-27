// roomSecrets/{teamId} { passwordHash, updatedAt }: the room password hash, in a server-only doc
// (members read their team doc in the browser, so the hash can never live there). The team doc
// carries only `passwordSet`, the room summary only `open` (docs/rooms-contract.md).
// Setting a password: any member (POST /api/team set_password, also the first password of a
// migrated room) or the admin (POST /api/admin/teams/[id]/password). The hash is computed BEFORE
// the transaction; the transaction writes the secret, `passwordSet: true` and the summary.
// Changing the password removes nobody.
import type { Team } from "@/lib/types";
import { toTeam } from "./convert-team";
import { type PasswordHasher, scryptHasher, validatePassword } from "./password";
import { paths } from "./paths";
import { readRooms, roomOf, upsertRoom, writeRooms } from "./rooms";
import type { DocData, DocStore, StoreTransaction } from "./store";

export const secretDoc = (passwordHash: string, now: number) => ({ passwordHash, updatedAt: now });

/** The stored hash, or null when the room has none (or the doc is malformed). */
export const hashOf = (data: DocData | null): string | null =>
  typeof data?.passwordHash === "string" && data.passwordHash ? data.passwordHash : null;

export async function readSecretHash(store: DocStore, teamId: string): Promise<string | null> {
  return hashOf(await store.get(paths.roomSecret(teamId)));
}

export type SetPasswordResult<E extends string> =
  { ok: true; team: Team } | { ok: false; code: E | "invalid_password" };

export interface RoomPasswords {
  /** A member of a room of `workshopId` (the caller's active workshop) sets its password. */
  setForMember(input: {
    workshopId: string;
    uid: string;
    password: string;
    now: number;
  }): Promise<SetPasswordResult<"not_in_team">>;
  /** The admin sets a room's password (no membership, no throttle). */
  setForTeam(input: {
    teamId: string;
    password: string;
    now: number;
  }): Promise<SetPasswordResult<"not_found">>;
}

const memberOf = (uid: string) => ({
  where: [{ field: "memberIds", op: "array-contains" as const, value: uid }],
});

/** Every read is done; writes the secret, the flag and the summary. */
async function writePassword(
  tx: StoreTransaction,
  team: Team,
  passwordHash: string,
  now: number,
): Promise<Team> {
  const rooms = await readRooms(tx, team.workshopId);
  const updated = { ...team, passwordSet: true };
  tx.set(paths.roomSecret(team.id), secretDoc(passwordHash, now));
  tx.set(paths.team(team.id), { passwordSet: true }, { merge: true });
  writeRooms(tx, team.workshopId, upsertRoom(rooms, roomOf(updated)), now);
  return updated;
}

export function createRoomPasswords(
  store: DocStore,
  hasher: PasswordHasher = scryptHasher,
): RoomPasswords {
  return {
    async setForMember({ workshopId, uid, password, now }) {
      const valid = validatePassword(password);
      if (!valid) return { ok: false, code: "invalid_password" };
      // Cheap membership check first: a non-member costs no hashing.
      const before = await store.list(paths.teams(), memberOf(uid));
      if (!before.some((row) => row.data.workshopId === workshopId)) {
        return { ok: false, code: "not_in_team" };
      }
      const passwordHash = await hasher.hash(valid);
      return store.transaction(async (tx) => {
        const rows = await tx.list(paths.teams(), memberOf(uid));
        const team = rows
          .map((row) => toTeam(row.id, row.data))
          .find((t) => t.workshopId === workshopId);
        if (!team) return { ok: false, code: "not_in_team" } as const;
        return { ok: true, team: await writePassword(tx, team, passwordHash, now) } as const;
      });
    },

    async setForTeam({ teamId, password, now }) {
      const valid = validatePassword(password);
      if (!valid) return { ok: false, code: "invalid_password" };
      if (!(await store.get(paths.team(teamId)))) return { ok: false, code: "not_found" };
      const passwordHash = await hasher.hash(valid);
      return store.transaction(async (tx) => {
        const data = await tx.get(paths.team(teamId));
        if (!data) return { ok: false, code: "not_found" } as const;
        const team = toTeam(teamId, data);
        return { ok: true, team: await writePassword(tx, team, passwordHash, now) } as const;
      });
    },
  };
}
