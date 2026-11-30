// Project repository (server writer side). Works against any DocStore. A project is created
// together with its team (src/lib/data/teams.ts), never by a chat turn.
import type { Project } from "@/lib/types";
import { toProject } from "./convert";
import { paths, type ProjectRef } from "./paths";
import type { DocStore } from "./store";

export interface NewProjectInput {
  teamId: string;
  workshopId: string;
  memberIds: string[];
  /** The team name (one team = one project for now). */
  title: string;
  now: number;
}

/** A new project starts at Empathy with empty stage state, no lock and no activity. */
export function newProjectDoc(input: NewProjectInput) {
  return {
    teamId: input.teamId,
    workshopId: input.workshopId,
    memberIds: [...input.memberIds],
    title: input.title,
    createdAt: input.now,
    updatedAt: input.now,
    messageCount: 0,
    stage: "empathy",
    stageEnteredAt: input.now,
    stageHistory: [],
    completedStages: [],
    questionsAnsweredInStage: 0,
    messagesInStage: 0,
    // Safe here: this doc is only written as a whole new document (never merged).
    artifacts: {},
    evidence: null,
    pendingTransition: null,
    shortcutRequests: 0,
    xp: 0,
    replyInProgress: null,
    memberActivity: {},
    brief: null,
    briefOriginAskedAt: null,
  };
}

export interface ProjectRepository {
  get(ref: ProjectRef): Promise<Project | null>;
  /** Projects of a team (one for now), oldest first. */
  listForTeam(teamId: string): Promise<Project[]>;
}

export function createProjectRepository(store: DocStore): ProjectRepository {
  return {
    async get(ref) {
      const data = await store.get(paths.project(ref));
      return data ? toProject(ref.projectId, data) : null;
    },
    async listForTeam(teamId) {
      const rows = await store.list(paths.projects(), {
        where: [{ field: "teamId", op: "==", value: teamId }],
      });
      return rows
        .map((row) => toProject(row.id, row.data))
        .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    },
  };
}
