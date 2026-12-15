// Workshop repository (server only). The join code is reserved first with a create-if-absent on
// joinCodes/{code} (retry on conflict), then the workshop is written; lookups go through it.
// Closing / reopening also writes `workshopClosed` on every team of the workshop, so the students'
// team listener moves them to the end screen and the server refuses chat, stage moves and brief
// saves (docs/must-list-contract.md A2).
import { he } from "@/i18n/he";
import { DEFAULT_WORKSHOP_ID } from "@/lib/flow/default-workshop";
import { newId } from "@/lib/ids";
import type { Project, Workshop, WorkshopStatus } from "@/lib/types";
import {
  generateJoinCode,
  JOIN_CODE_LENGTH,
  MAX_CODE_ATTEMPTS,
  parseCode,
  type RandomInt,
} from "./codes";
import { toProject } from "./convert";
import { toTeam, toWorkshop } from "./convert-team";
import { paths } from "./paths";
import type { DocData, DocStore, StoreTransaction } from "./store";

/** Team docs written per transaction when a workshop is closed (Firestore allows 500 writes). */
export const TEAMS_PER_WRITE = 400;

export interface CreateWorkshopInput {
  name: string;
  createdBy: string;
  now: number;
}

export interface WorkshopRepository {
  create(input: CreateWorkshopInput): Promise<Workshop>;
  get(id: string): Promise<Workshop | null>;
  /** Ignores spaces and dashes, accepts Arabic-Indic digits. Null for a wrong / malformed code. */
  findByJoinCode(input: string): Promise<Workshop | null>;
  /** Newest first. */
  list(): Promise<Workshop[]>;
  /**
   * False when the workshop does not exist. Writes `workshopClosed` on every team of the workshop
   * too: in one transaction up to TEAMS_PER_WRITE teams, else in chunks with the workshop status
   * written LAST (a failure leaves the old status showing, and the admin simply retries).
   */
  setStatus(id: string, status: WorkshopStatus): Promise<boolean>;
}

export class CodeSpaceExhaustedError extends Error {
  constructor(kind: string) {
    super(`Could not find a free ${kind} code after ${MAX_CODE_ATTEMPTS} attempts`);
    this.name = "CodeSpaceExhaustedError";
  }
}

export function createWorkshopRepository(
  store: DocStore,
  options: { random?: RandomInt; newId?: () => string } = {},
): WorkshopRepository {
  const makeId = options.newId ?? newId;
  const repo: WorkshopRepository = {
    async create(input) {
      const id = makeId();
      for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
        const joinCode = generateJoinCode(options.random);
        if (!(await store.create(paths.joinCode(joinCode), { workshopId: id }))) continue;
        const doc = {
          name: input.name,
          joinCode,
          status: "open",
          createdBy: input.createdBy,
          createdAt: input.now,
        };
        await store.set(paths.workshop(id), doc);
        return toWorkshop(id, doc);
      }
      throw new CodeSpaceExhaustedError("join");
    },
    async get(id) {
      const data = await store.get(paths.workshop(id));
      return data ? toWorkshop(id, data) : null;
    },
    async findByJoinCode(input) {
      const code = parseCode(input, JOIN_CODE_LENGTH);
      if (!code) return null;
      const entry = await store.get(paths.joinCode(code));
      const workshopId = typeof entry?.workshopId === "string" ? entry.workshopId : null;
      return workshopId ? repo.get(workshopId) : null;
    },
    async list() {
      const rows = await store.list(paths.workshops());
      return rows
        .map((row) => toWorkshop(row.id, row.data))
        .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
    },
    async setStatus(id, status) {
      if (!(await store.get(paths.workshop(id)))) return false;
      const teams = await store.list(paths.teams(), {
        where: [{ field: "workshopId", op: "==", value: id }],
      });
      const workshopClosed = status === "closed";
      const chunks: string[][] = [];
      for (let i = 0; i < teams.length; i += TEAMS_PER_WRITE) {
        chunks.push(teams.slice(i, i + TEAMS_PER_WRITE).map((team) => team.id));
      }
      if (chunks.length === 0) chunks.push([]);
      for (const [index, teamIds] of chunks.entries()) {
        const last = index === chunks.length - 1;
        await store.transaction(async (tx) => {
          for (const teamId of teamIds) {
            tx.set(paths.team(teamId), { workshopClosed }, { merge: true });
          }
          if (last) tx.set(paths.workshop(id), { status }, { merge: true });
        });
      }
      return true;
    },
  };
  return repo;
}

/**
 * The one default workshop (docs/simplify-contract.md, Track A): read it, or create it when it is
 * missing. Create-if-absent, so two first sign-ins at once cannot overwrite each other (nor an
 * admin's close). It has NO join code and no joinCodes/{code} doc: nobody joins by code any more
 * (toWorkshop reads the missing code as "").
 */
export async function ensureDefaultWorkshop(store: DocStore, now: number): Promise<Workshop> {
  const path = paths.workshop(DEFAULT_WORKSHOP_ID);
  const existing = await store.get(path);
  if (existing) return toWorkshop(DEFAULT_WORKSHOP_ID, existing);
  const doc = {
    name: he.admin.defaultWorkshopName,
    status: "open",
    createdBy: "system",
    createdAt: now,
  };
  if (await store.create(path, doc)) return toWorkshop(DEFAULT_WORKSHOP_ID, doc);
  // Lost the race: someone else created it in between.
  return toWorkshop(DEFAULT_WORKSHOP_ID, (await store.get(path)) ?? doc);
}

/**
 * Closed when EITHER the team's `workshopClosed` copy OR the workshop doc's status says so: teams
 * written before the copy existed are still enforced without running the sync script.
 */
export function isWorkshopClosed(teamData: DocData | null, workshopData: DocData | null): boolean {
  return teamData?.workshopClosed === true || workshopData?.status === "closed";
}

/**
 * Reads the team and workshop docs of the project INSIDE the caller's transaction (two reads, in
 * parallel), so a close that lands while the request is in flight conflicts with its write.
 */
export async function readWorkshopClosed(
  tx: StoreTransaction,
  project: Pick<Project, "teamId" | "workshopId">,
): Promise<boolean> {
  const [teamData, workshopData] = await Promise.all([
    project.teamId ? tx.get(paths.team(project.teamId)) : Promise.resolve(null),
    project.workshopId ? tx.get(paths.workshop(project.workshopId)) : Promise.resolve(null),
  ]);
  return isWorkshopClosed(teamData, workshopData);
}

/**
 * The project's team is in a closed workshop (read from the team doc's `workshopClosed`). False
 * for a missing project or team, and for a caller who is not a member (their own check answers
 * `forbidden` / `not_found` instead, so nothing leaks).
 */
export async function isWorkshopClosedForMember(
  store: DocStore,
  projectId: string,
  uid: string,
): Promise<boolean> {
  const projectData = await store.get(paths.project({ projectId }));
  if (!projectData) return false;
  const project = toProject(projectId, projectData);
  if (!project.memberIds.includes(uid) || !project.teamId) return false;
  const teamData = await store.get(paths.team(project.teamId));
  return teamData ? toTeam(project.teamId, teamData).workshopClosed === true : false;
}
