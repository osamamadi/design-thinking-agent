// Team repository (server only). Creating a team creates its project in the SAME transaction;
// joining updates team.memberIds, team.members and project.memberIds together. Rules enforced
// here (inside the transaction, so two students racing for the last seat cannot both win):
// at most MAX_TEAM_SIZE members, one team per workshop per student, no joins into a closed
// workshop. Team codes are reserved through teamCodes/{code} in the same transaction.
import { newId } from "@/lib/ids";
import type { FlowErrorCode, Team, TeamMember } from "@/lib/types";
import {
  generateCode,
  MAX_CODE_ATTEMPTS,
  parseCode,
  TEAM_CODE_LENGTH,
  type RandomInt,
} from "./codes";
import { toTeam, toWorkshop } from "./convert-team";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import type { DocStore, StoreTransaction } from "./store";
import { CodeSpaceExhaustedError } from "./workshops";

export const MAX_TEAM_SIZE = 4;

export type TeamErrorCode = Extract<
  FlowErrorCode,
  "not_found" | "workshop_closed" | "team_full" | "already_in_team"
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
  /** As typed (normalised here). */
  teamCode: string;
  member: TeamMember;
}

export interface TeamRepository {
  create(input: CreateTeamInput): Promise<TeamResult>;
  join(input: JoinTeamInput): Promise<TeamResult>;
  get(teamId: string): Promise<Team | null>;
  findByCode(input: string): Promise<Team | null>;
  /** Teams the user belongs to (any workshop), oldest first. */
  listForUser(uid: string): Promise<Team[]>;
  /** Teams of a workshop, oldest first. */
  listForWorkshop(workshopId: string): Promise<Team[]>;
  /** Every team (admin: team counts per workshop), oldest first. */
  listAll(): Promise<Team[]>;
}

const byCreated = (a: Team, b: Team) => a.createdAt - b.createdAt || a.id.localeCompare(b.id);

async function teamsOfUser(tx: StoreTransaction, uid: string): Promise<Team[]> {
  const rows = await tx.list(paths.teams(), {
    where: [{ field: "memberIds", op: "array-contains", value: uid }],
  });
  return rows.map((row) => toTeam(row.id, row.data));
}

const memberDoc = (m: TeamMember) => ({ uid: m.uid, name: m.name, photoURL: m.photoURL });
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

const fail = (code: TeamErrorCode): TeamResult => ({ ok: false, code });

export function createTeamRepository(
  store: DocStore,
  options: { random?: RandomInt; newId?: () => string } = {},
): TeamRepository {
  const makeId = options.newId ?? newId;

  /** One attempt with one candidate code; null = the code is taken, try another. */
  const tryCreate = (input: CreateTeamInput, teamCode: string, teamId: string, projectId: string) =>
    store.transaction(async (tx): Promise<TeamResult | null> => {
      const [workshopData, codeEntry, mine] = await Promise.all([
        tx.get(paths.workshop(input.workshopId)),
        tx.get(paths.teamCode(teamCode)),
        teamsOfUser(tx, input.member.uid),
      ]);
      if (!workshopData) return fail("not_found");
      if (toWorkshop(input.workshopId, workshopData).status === "closed") {
        return fail("workshop_closed");
      }
      if (mine.some((t) => t.workshopId === input.workshopId)) return fail("already_in_team");
      if (codeEntry) return null;

      const memberIds = [input.member.uid];
      const teamDoc = newTeamDoc(input, teamCode, projectId);
      tx.set(paths.teamCode(teamCode), { teamId });
      tx.set(paths.team(teamId), teamDoc);
      tx.set(
        paths.project({ projectId }),
        newProjectDoc({
          teamId,
          workshopId: input.workshopId,
          memberIds,
          title: input.name,
          now: input.now,
        }),
      );
      return { ok: true, team: toTeam(teamId, teamDoc) };
    });

  const repo: TeamRepository = {
    async create(input) {
      const teamId = makeId();
      const projectId = makeId();
      for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
        const result = await tryCreate(
          input,
          generateCode(TEAM_CODE_LENGTH, options.random),
          teamId,
          projectId,
        );
        if (result) return result;
      }
      throw new CodeSpaceExhaustedError("team");
    },

    async join(input) {
      const code = parseCode(input.teamCode, TEAM_CODE_LENGTH);
      const entry = code ? await store.get(paths.teamCode(code)) : null;
      const teamId = typeof entry?.teamId === "string" ? entry.teamId : null;
      if (!teamId) return fail("not_found");
      const { uid } = input.member;

      return store.transaction(async (tx) => {
        const teamData = await tx.get(paths.team(teamId));
        if (!teamData) return fail("not_found");
        const team = toTeam(teamId, teamData);
        const projectPath = paths.project({ projectId: team.projectId });
        const [workshopData, projectData, mine] = await Promise.all([
          tx.get(paths.workshop(team.workshopId)),
          team.projectId ? tx.get(projectPath) : Promise.resolve(null),
          teamsOfUser(tx, uid),
        ]);
        // Idempotent: joining the team you are already in is fine, even after the workshop closed.
        if (team.memberIds.includes(uid)) return { ok: true, team } as const;
        if (!workshopData) return fail("not_found");
        if (toWorkshop(team.workshopId, workshopData).status === "closed") {
          return fail("workshop_closed");
        }
        if (mine.some((t) => t.workshopId === team.workshopId)) return fail("already_in_team");
        if (team.memberIds.length >= MAX_TEAM_SIZE) return fail("team_full");

        const memberIds = [...team.memberIds, uid];
        const members = [...team.members.map(memberDoc), memberDoc(input.member)];
        tx.set(paths.team(teamId), { memberIds, members }, { merge: true });
        if (projectData) tx.set(projectPath, { memberIds }, { merge: true });
        return { ok: true, team: { ...team, memberIds, members } } as const;
      });
    },

    async get(teamId) {
      const data = await store.get(paths.team(teamId));
      return data ? toTeam(teamId, data) : null;
    },
    async findByCode(input) {
      const code = parseCode(input, TEAM_CODE_LENGTH);
      const entry = code ? await store.get(paths.teamCode(code)) : null;
      return typeof entry?.teamId === "string" ? repo.get(entry.teamId) : null;
    },
    async listForUser(uid) {
      const rows = await store.list(paths.teams(), {
        where: [{ field: "memberIds", op: "array-contains", value: uid }],
      });
      return rows.map((row) => toTeam(row.id, row.data)).sort(byCreated);
    },
    async listForWorkshop(workshopId) {
      const rows = await store.list(paths.teams(), {
        where: [{ field: "workshopId", op: "==", value: workshopId }],
      });
      return rows.map((row) => toTeam(row.id, row.data)).sort(byCreated);
    },
    async listAll() {
      const rows = await store.list(paths.teams());
      return rows.map((row) => toTeam(row.id, row.data)).sort(byCreated);
    },
  };
  return repo;
}
