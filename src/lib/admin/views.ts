// Read models of the admin pages (server only, framework-free: tested on the memory store).
// No composite indexes: every query is a single-field one, sorting happens in memory
// (classroom scale: a few workshops, ~10 teams, a few hundred messages each).
import { createBriefRepository } from "@/lib/data/briefs";
import { createEventRepository } from "@/lib/data/events";
import { createMessageRepository } from "@/lib/data/messages";
import { createProjectRepository } from "@/lib/data/projects";
import type { DocStore } from "@/lib/data/store";
import { createTeamRepository } from "@/lib/data/teams";
import { createWorkshopRepository } from "@/lib/data/workshops";
import type {
  AdminTeamDetail,
  AdminTeamRow,
  AdminWorkshopDetail,
  AdminWorkshopSummary,
  Message,
  Team,
  Workshop,
} from "@/lib/types";

export function toWorkshopSummary(workshop: Workshop, teamCount: number): AdminWorkshopSummary {
  return {
    id: workshop.id,
    name: workshop.name,
    joinCode: workshop.joinCode,
    status: workshop.status,
    createdAt: workshop.createdAt,
    teamCount,
  };
}

/** Every workshop, newest first, with its number of teams. */
export async function listWorkshopSummaries(store: DocStore): Promise<AdminWorkshopSummary[]> {
  const [workshops, teams] = await Promise.all([
    createWorkshopRepository(store).list(),
    createTeamRepository(store).listAll(),
  ]);
  const counts = new Map<string, number>();
  for (const team of teams) counts.set(team.workshopId, (counts.get(team.workshopId) ?? 0) + 1);
  return workshops.map((w) => toWorkshopSummary(w, counts.get(w.id) ?? 0));
}

/** Latest message time, else the team's createdAt (contract: AdminTeamRow.lastActivityAt). */
export function lastActivityOf(team: Pick<Team, "createdAt">, messages: Message[]): number {
  let latest = 0;
  for (const m of messages) latest = Math.max(latest, m.createdAt);
  return latest || team.createdAt;
}

/** Latest activity first; ties by name then id so the order is stable between polls. */
export function sortTeamRows(rows: AdminTeamRow[]): AdminTeamRow[] {
  return [...rows].sort(
    (a, b) =>
      b.lastActivityAt - a.lastActivityAt ||
      a.name.localeCompare(b.name) ||
      a.teamId.localeCompare(b.teamId),
  );
}

async function teamRow(store: DocStore, team: Team): Promise<AdminTeamRow> {
  const ref = { projectId: team.projectId };
  const [project, messages] = team.projectId
    ? await Promise.all([
        createProjectRepository(store).get(ref),
        createMessageRepository(store).listAll(ref),
      ])
    : [null, []];
  return {
    teamId: team.id,
    projectId: team.projectId,
    name: team.name,
    passwordSet: team.passwordSet,
    memberNames: team.members.map((m) => m.name),
    members: team.members.map((m) => ({ uid: m.uid, name: m.name })),
    stage: project?.stage ?? "empathy",
    // Counted from the messages themselves: project.messageCount only counts finished turns.
    messageCount: messages.length,
    shortcutRequests: project?.shortcutRequests ?? 0,
    lastActivityAt: lastActivityOf(team, messages),
    hasPersona: Boolean(project?.artifacts.persona),
    basedOnRealData: project?.brief?.qualifies === true,
  };
}

/** Null when the workshop does not exist. */
export async function buildWorkshopDetail(
  store: DocStore,
  workshopId: string,
): Promise<AdminWorkshopDetail | null> {
  const workshop = await createWorkshopRepository(store).get(workshopId);
  if (!workshop) return null;
  const teams = await createTeamRepository(store).listForWorkshop(workshopId);
  const rows = await Promise.all(teams.map((team) => teamRow(store, team)));
  return { workshop: toWorkshopSummary(workshop, teams.length), teams: sortTeamRows(rows) };
}

/** Null when the team or its project does not exist. */
export async function buildTeamDetail(
  store: DocStore,
  teamId: string,
): Promise<AdminTeamDetail | null> {
  const team = await createTeamRepository(store).get(teamId);
  if (!team || !team.projectId) return null;
  const ref = { projectId: team.projectId };
  const [project, messages, events, brief] = await Promise.all([
    createProjectRepository(store).get(ref),
    createMessageRepository(store).listAll(ref),
    createEventRepository(store).list(ref),
    createBriefRepository(store).current(ref),
  ]);
  if (!project) return null;
  return {
    team: {
      id: team.id,
      workshopId: team.workshopId,
      name: team.name,
      passwordSet: team.passwordSet,
      members: team.members,
    },
    project: {
      id: project.id,
      stage: project.stage,
      stageHistory: project.stageHistory,
      completedStages: project.completedStages,
      artifacts: project.artifacts,
      shortcutRequests: project.shortcutRequests,
      messageCount: messages.length,
    },
    messages,
    events,
    brief,
  };
}
