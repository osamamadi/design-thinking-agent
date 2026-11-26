// Workshop repository (server only). The join code is reserved first with a create-if-absent on
// joinCodes/{code} (retry on conflict), then the workshop is written; lookups go through it.
import { newId } from "@/lib/ids";
import type { Workshop, WorkshopStatus } from "@/lib/types";
import {
  generateCode,
  JOIN_CODE_LENGTH,
  MAX_CODE_ATTEMPTS,
  parseCode,
  type RandomInt,
} from "./codes";
import { toWorkshop } from "./convert-team";
import { paths } from "./paths";
import type { DocStore } from "./store";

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
  /** False when the workshop does not exist. */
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
        const joinCode = generateCode(JOIN_CODE_LENGTH, options.random);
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
      await store.set(paths.workshop(id), { status }, { merge: true });
      return true;
    },
  };
  return repo;
}
