// Team (room) repository (server only, docs/rooms-contract.md v2). Every room is locked with a
// password its creator chooses; only a scrypt hash is stored, in roomSecrets/{teamId}
// (room-secrets.ts); the team doc carries `passwordSet`. Hashing and verifying run OUTSIDE the
// transactions (slow, and transactions retry).
// Creating a room creates its project, its secret and its summary entry in the SAME transaction;
// joining updates team.memberIds, team.members and project.memberIds together. Rules enforced
// inside the transaction (two students racing for the last seat cannot both win): at most
// MAX_TEAM_SIZE members, one room per workshop per student, no joins into a closed workshop,
// room names unique per workshop (room-name.ts; checked against roomSummaries).
// Every mutation also updates roomSummaries/{workshopId} (rooms.ts) in the same transaction.
// Wrong passwords are throttled per student and workshop (throttle.ts).
// Leaving, auto-delete and the admin move / remove live in team-membership.ts.
import { newId } from "@/lib/ids";
import type { FlowErrorCode, Team, TeamMember } from "@/lib/types";
import { toTeam, toWorkshop } from "./convert-team";
import { type PasswordHasher, scryptHasher, validatePassword } from "./password";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import { hashOf, readSecretHash, secretDoc } from "./room-secrets";
import { isRoomNameTaken } from "./room-name";
import { isCurrentRoomList, readRooms, roomOf, toRoomList, upsertRoom, writeRooms } from "./rooms";
import type { DocStore, StoreTransaction } from "./store";
import { throttled, throttleKeys } from "./throttle";

export const MAX_TEAM_SIZE = 4;

export type TeamErrorCode = Extract<
  FlowErrorCode,
  | "not_found"
  | "room_not_open"
  | "wrong_password"
  | "invalid_password"
  | "workshop_closed"
  | "team_full"
  | "already_in_team"
  | "name_taken"
>;
export type TeamResult =
  | { ok: true; team: Team }
  | { ok: false; code: TeamErrorCode }
  | { ok: false; code: "too_many_attempts"; retryAfterSec: number };

export interface CreateTeamInput {
  workshopId: string;
  name: string;
  /** As typed (validated and normalised here). */
  password: string;
  /** The creator, who becomes the first member. */
  member: TeamMember;
  now: number;
}

export interface JoinTeamInput {
  /** The caller's active workshop: a room of another workshop is `not_found`. */
  workshopId: string;
  teamId: string;
  /** As typed (validated and normalised here). */
  password: string;
  member: TeamMember;
  now: number;
}

export interface TeamRepository {
  create(input: CreateTeamInput): Promise<TeamResult>;
  join(input: JoinTeamInput): Promise<TeamResult>;
  get(teamId: string): Promise<Team | null>;
  /** Teams the user belongs to (any workshop), oldest first. */
  listForUser(uid: string): Promise<Team[]>;
  /** Teams of a workshop, oldest first. */
  listForWorkshop(workshopId: string): Promise<Team[]>;
  /** Every team (admin: team counts per workshop), oldest first. */
  listAll(): Promise<Team[]>;
}

export const byCreated = (a: Team, b: Team) =>
  a.createdAt - b.createdAt || a.id.localeCompare(b.id);

const memberOf = (uid: string) => ({
  where: [{ field: "memberIds", op: "array-contains" as const, value: uid }],
});

export async function teamsOfUser(tx: StoreTransaction, uid: string): Promise<Team[]> {
  const rows = await tx.list(paths.teams(), memberOf(uid));
  return rows.map((row) => toTeam(row.id, row.data));
}

export const memberDoc = (m: TeamMember) => ({ uid: m.uid, name: m.name, photoURL: m.photoURL });

/** A new team: its creator is the only member, the password is set, no replies counted yet. */
export function newTeamDoc(input: Omit<CreateTeamInput, "password">, projectId: string) {
  return {
    workshopId: input.workshopId,
    name: input.name,
    passwordSet: true,
    memberIds: [input.member.uid],
    members: [memberDoc(input.member)],
    projectId,
    dailyReplies: { day: "", count: 0 },
    // Rooms can only be created in an open workshop.
    workshopClosed: false,
    createdBy: input.member.uid,
    createdAt: input.now,
  };
}

const fail = (code: TeamErrorCode): TeamResult => ({ ok: false, code });

export function createTeamRepository(
  store: DocStore,
  options: { newId?: () => string; hasher?: PasswordHasher } = {},
): TeamRepository {
  const makeId = options.newId ?? newId;
  const hasher = options.hasher ?? scryptHasher;

  const listWorkshop = async (workshopId: string) => {
    const rows = await store.list(paths.teams(), {
      where: [{ field: "workshopId", op: "==", value: workshopId }],
    });
    return rows.map((row) => toTeam(row.id, row.data)).sort(byCreated);
  };

  /** Names of the workshop's rooms: the summary doc (one read), else the teams themselves. */
  const roomNames = async (workshopId: string): Promise<string[]> => {
    const data = await store.get(paths.roomSummary(workshopId));
    if (isCurrentRoomList(data)) return toRoomList(data).rooms.map((r) => r.name);
    return (await listWorkshop(workshopId)).map((t) => t.name);
  };

  const inWorkshop = async (uid: string, workshopId: string) =>
    (await store.list(paths.teams(), memberOf(uid))).some(
      (row) => row.data.workshopId === workshopId,
    );

  const repo: TeamRepository = {
    async create(input) {
      const password = validatePassword(input.password);
      if (!password) return fail("invalid_password");
      // Cheap check before hashing (re-checked in the transaction).
      if (await inWorkshop(input.member.uid, input.workshopId)) return fail("already_in_team");
      if (isRoomNameTaken(await roomNames(input.workshopId), input.name)) return fail("name_taken");
      const passwordHash = await hasher.hash(password);
      const teamId = makeId();
      const projectId = makeId();
      return store.transaction(async (tx): Promise<TeamResult> => {
        const [workshopData, mine] = await Promise.all([
          tx.get(paths.workshop(input.workshopId)),
          teamsOfUser(tx, input.member.uid),
        ]);
        if (!workshopData) return fail("not_found");
        if (toWorkshop(input.workshopId, workshopData).status === "closed") {
          return fail("workshop_closed");
        }
        if (mine.some((t) => t.workshopId === input.workshopId)) return fail("already_in_team");
        const rooms = await readRooms(tx, input.workshopId);
        if (
          isRoomNameTaken(
            rooms.map((r) => r.name),
            input.name,
          )
        )
          return fail("name_taken");

        const teamDoc = newTeamDoc(input, projectId);
        const team = toTeam(teamId, teamDoc);
        tx.set(paths.team(teamId), teamDoc);
        tx.set(
          paths.project({ projectId }),
          newProjectDoc({
            teamId,
            workshopId: input.workshopId,
            memberIds: teamDoc.memberIds,
            title: input.name,
            now: input.now,
          }),
        );
        tx.set(paths.roomSecret(teamId), secretDoc(passwordHash, input.now));
        writeRooms(tx, input.workshopId, upsertRoom(rooms, roomOf(team)), input.now);
        return { ok: true, team };
      });
    },

    /**
     * Order (contract): not_found -> room_not_open (before any hashing) -> throttle ->
     * wrong_password -> already a member (idempotent ok) -> workshop_closed ->
     * already_in_team -> team_full.
     */
    async join(input) {
      const password = validatePassword(input.password);
      if (!password) return fail("invalid_password");
      const { uid } = input.member;
      const team = await repo.get(input.teamId);
      if (!team || team.workshopId !== input.workshopId) return fail("not_found");
      const storedHash = team.passwordSet ? await readSecretHash(store, team.id) : null;
      if (!storedHash) return fail("room_not_open");

      const outcome = await throttled(
        store,
        throttleKeys.room(input.workshopId, uid),
        input.now,
        () => hasher.verify(password, storedHash),
        (right) => !right,
      );
      if (outcome.locked) {
        return { ok: false, code: "too_many_attempts", retryAfterSec: outcome.retryAfterSec };
      }
      if (!outcome.result) return fail("wrong_password");

      return store.transaction(async (tx): Promise<TeamResult> => {
        const [teamData, secretData] = await Promise.all([
          tx.get(paths.team(input.teamId)),
          tx.get(paths.roomSecret(input.teamId)),
        ]);
        const current = teamData ? toTeam(input.teamId, teamData) : null;
        if (!current || current.workshopId !== input.workshopId) return fail("not_found");
        // The password changed between the check and now: the one typed is no longer right.
        if (!current.passwordSet || hashOf(secretData) !== storedHash) {
          return fail("wrong_password");
        }
        // Idempotent: joining the room you are already in is fine, even after the workshop closed.
        if (current.memberIds.includes(uid)) return { ok: true, team: current };

        const projectPath = paths.project({ projectId: current.projectId });
        const [workshopData, projectData, mine, rooms] = await Promise.all([
          tx.get(paths.workshop(current.workshopId)),
          current.projectId ? tx.get(projectPath) : Promise.resolve(null),
          teamsOfUser(tx, uid),
          readRooms(tx, current.workshopId),
        ]);
        if (!workshopData) return fail("not_found");
        if (toWorkshop(current.workshopId, workshopData).status === "closed") {
          return fail("workshop_closed");
        }
        if (mine.some((t) => t.workshopId === current.workshopId)) return fail("already_in_team");
        if (current.memberIds.length >= MAX_TEAM_SIZE) return fail("team_full");

        const memberIds = [...current.memberIds, uid];
        const members = [...current.members.map(memberDoc), memberDoc(input.member)];
        const joined = { ...current, memberIds, members };
        tx.set(paths.team(current.id), { memberIds, members }, { merge: true });
        if (projectData) tx.set(projectPath, { memberIds }, { merge: true });
        writeRooms(tx, current.workshopId, upsertRoom(rooms, roomOf(joined)), input.now);
        return { ok: true, team: joined };
      });
    },

    async get(teamId) {
      const data = await store.get(paths.team(teamId));
      return data ? toTeam(teamId, data) : null;
    },
    async listForUser(uid) {
      const rows = await store.list(paths.teams(), memberOf(uid));
      return rows.map((row) => toTeam(row.id, row.data)).sort(byCreated);
    },
    listForWorkshop: listWorkshop,
    async listAll() {
      const rows = await store.list(paths.teams());
      return rows.map((row) => toTeam(row.id, row.data)).sort(byCreated);
    },
  };
  return repo;
}
