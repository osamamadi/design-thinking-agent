// Team (room) repository (server only, docs/rooms-contract.md). Every room is locked by a
// 4-digit code that is unique WITHIN its workshop. Creating a room creates its project in the
// SAME transaction; joining updates team.memberIds, team.members and project.memberIds together.
// Rules enforced inside the transaction (two students racing for the last seat cannot both win):
// at most MAX_TEAM_SIZE members, one room per workshop per student, no joins into a closed
// workshop. Every mutation also updates roomSummaries/{workshopId} (rooms.ts) in the same
// transaction; since they all read and write that doc, Firestore serialises them per workshop
// (which also makes the room-code uniqueness check race-free).
// Leaving, auto-delete and the admin move / remove live in team-membership.ts.
import { newId } from "@/lib/ids";
import type { FlowErrorCode, Team, TeamMember } from "@/lib/types";
import {
  generateCode,
  MAX_CODE_ATTEMPTS,
  parseCode,
  sameCode,
  TEAM_CODE_LENGTH,
  type RandomInt,
} from "./codes";
import { toTeam, toWorkshop } from "./convert-team";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import { readRooms, roomOf, upsertRoom, writeRooms } from "./rooms";
import type { DocStore, StoreTransaction } from "./store";
import { CodeSpaceExhaustedError } from "./workshops";

export const MAX_TEAM_SIZE = 4;

export type TeamErrorCode = Extract<
  FlowErrorCode,
  "not_found" | "wrong_code" | "workshop_closed" | "team_full" | "already_in_team"
>;
export type TeamResult = { ok: true; team: Team } | { ok: false; code: TeamErrorCode };

export interface CreateTeamInput {
  workshopId: string;
  name: string;
  /** The creator, who becomes the first member. */
  member: TeamMember;
  now: number;
}

export interface JoinTeamInput {
  /** The caller's active workshop: a room of another workshop is `not_found`. */
  workshopId: string;
  teamId: string;
  /** As typed (normalised here). */
  teamCode: string;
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

export async function teamsOfUser(tx: StoreTransaction, uid: string): Promise<Team[]> {
  const rows = await tx.list(paths.teams(), {
    where: [{ field: "memberIds", op: "array-contains", value: uid }],
  });
  return rows.map((row) => toTeam(row.id, row.data));
}

export const memberDoc = (m: TeamMember) => ({ uid: m.uid, name: m.name, photoURL: m.photoURL });

/** A new team: its creator is the only member, no companion replies counted yet. */
export function newTeamDoc(input: CreateTeamInput, teamCode: string, projectId: string) {
  return {
    workshopId: input.workshopId,
    name: input.name,
    teamCode,
    memberIds: [input.member.uid],
    members: [memberDoc(input.member)],
    projectId,
    dailyReplies: { day: "", count: 0 },
    createdBy: input.member.uid,
    createdAt: input.now,
  };
}

/** A random room code not used by `taken`; throws when none is found. */
function freeRoomCode(taken: Set<string>, random?: RandomInt): string {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateCode(TEAM_CODE_LENGTH, random);
    if (!taken.has(code)) return code;
  }
  throw new CodeSpaceExhaustedError("room");
}

const fail = (code: TeamErrorCode): TeamResult => ({ ok: false, code });

export function createTeamRepository(
  store: DocStore,
  options: { random?: RandomInt; newId?: () => string } = {},
): TeamRepository {
  const makeId = options.newId ?? newId;

  const listWorkshop = async (workshopId: string) => {
    const rows = await store.list(paths.teams(), {
      where: [{ field: "workshopId", op: "==", value: workshopId }],
    });
    return rows.map((row) => toTeam(row.id, row.data)).sort(byCreated);
  };

  const repo: TeamRepository = {
    async create(input) {
      const teamId = makeId();
      const projectId = makeId();
      return store.transaction(async (tx): Promise<TeamResult> => {
        const [workshopData, mine, siblingRows] = await Promise.all([
          tx.get(paths.workshop(input.workshopId)),
          teamsOfUser(tx, input.member.uid),
          tx.list(paths.teams(), {
            where: [{ field: "workshopId", op: "==", value: input.workshopId }],
          }),
        ]);
        if (!workshopData) return fail("not_found");
        if (toWorkshop(input.workshopId, workshopData).status === "closed") {
          return fail("workshop_closed");
        }
        if (mine.some((t) => t.workshopId === input.workshopId)) return fail("already_in_team");
        const siblings = siblingRows.map((row) => toTeam(row.id, row.data));
        const rooms = await readRooms(tx, input.workshopId, siblings);

        const teamCode = freeRoomCode(new Set(siblings.map((t) => t.teamCode)), options.random);
        const teamDoc = newTeamDoc(input, teamCode, projectId);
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
        writeRooms(tx, input.workshopId, upsertRoom(rooms, roomOf(team)), input.now);
        return { ok: true, team };
      });
    },

    async join(input) {
      const typed = parseCode(input.teamCode, TEAM_CODE_LENGTH);
      const { uid } = input.member;
      return store.transaction(async (tx): Promise<TeamResult> => {
        const teamData = await tx.get(paths.team(input.teamId));
        const team = teamData ? toTeam(input.teamId, teamData) : null;
        if (!team || team.workshopId !== input.workshopId) return fail("not_found");
        // The code is checked FIRST: without it, nothing else (not even "full") is revealed.
        if (!typed || !sameCode(typed, team.teamCode)) return fail("wrong_code");
        // Idempotent: joining the room you are already in is fine, even after the workshop closed.
        if (team.memberIds.includes(uid)) return { ok: true, team };

        const projectPath = paths.project({ projectId: team.projectId });
        const [workshopData, projectData, mine, rooms] = await Promise.all([
          tx.get(paths.workshop(team.workshopId)),
          team.projectId ? tx.get(projectPath) : Promise.resolve(null),
          teamsOfUser(tx, uid),
          readRooms(tx, team.workshopId),
        ]);
        if (!workshopData) return fail("not_found");
        if (toWorkshop(team.workshopId, workshopData).status === "closed") {
          return fail("workshop_closed");
        }
        if (mine.some((t) => t.workshopId === team.workshopId)) return fail("already_in_team");
        if (team.memberIds.length >= MAX_TEAM_SIZE) return fail("team_full");

        const memberIds = [...team.memberIds, uid];
        const members = [...team.members.map(memberDoc), memberDoc(input.member)];
        const joined = { ...team, memberIds, members };
        tx.set(paths.team(team.id), { memberIds, members }, { merge: true });
        if (projectData) tx.set(projectPath, { memberIds }, { merge: true });
        writeRooms(tx, team.workshopId, upsertRoom(rooms, roomOf(joined)), input.now);
        return { ok: true, team: joined };
      });
    },

    async get(teamId) {
      const data = await store.get(paths.team(teamId));
      return data ? toTeam(teamId, data) : null;
    },
    async listForUser(uid) {
      const rows = await store.list(paths.teams(), {
        where: [{ field: "memberIds", op: "array-contains", value: uid }],
      });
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
