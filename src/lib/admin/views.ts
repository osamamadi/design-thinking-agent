// Read models of the admin pages (server only, framework-free: tested on the memory store).
// No composite indexes: every query is a single-field one, sorting happens in memory
// (classroom scale: a few workshops, ~10 teams, a few hundred messages each).
// Read cost (docs/must-list-contract.md A4): the workshop poll reads the workshop, its teams and
// their projects (1 + teams x 2 documents): the message count and the latest activity come from
// fields kept on the project when messages are saved. A project from before those fields falls
// back to reading its messages once. The team view's later polls send `since` and get only newer
// messages and events.
import { studentMessageCountOf } from "@/lib/data/begin-turn";
import { createBriefRepository } from "@/lib/data/briefs";
import { toMessage, toProject, toProjectEvent } from "@/lib/data/convert";
import { createEventRepository } from "@/lib/data/events";
import { createMessageRepository } from "@/lib/data/messages";
import { paths } from "@/lib/data/paths";
import type { DocData, DocStore } from "@/lib/data/store";
import { createTeamRepository } from "@/lib/data/teams";
import { createWorkshopRepository } from "@/lib/data/workshops";
import type {
  AdminTeamDetail,
  AdminTeamRow,
  AdminWorkshopDetail,
  AdminWorkshopSummary,
  Message,
  Project,
  ProjectEvent,
  Team,
  Workshop,
} from "@/lib/types";

/**
 * The team view's incremental poll re-reads this much before `since`, so a message saved a little
 * out of order (another server's clock, a transaction that committed late) is never lost. The
 * client de-duplicates by id.
 */
export const SINCE_OVERLAP_MS = 2 * 60_000;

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

/**
 * Message count and latest message time from the project doc alone: student messages are counted
 * when saved (`studentMessageCount`, begin-turn.ts), each finished turn adds one reply
 * (`messageCount` += 2, of which one is the reply), the latest student message is in
 * `memberActivity` and the latest reply time is `updatedAt`. null = a project from before the
 * count existed (read its messages instead).
 */
export function cheapActivity(
  project: Project,
  data: DocData,
): { messageCount: number; lastMessageAt: number } | null {
  const students = studentMessageCountOf(data);
  if (students === null) return null;
  const replies = Math.floor(project.messageCount / 2);
  let last = replies > 0 ? project.updatedAt : 0;
  for (const at of Object.values(project.memberActivity)) last = Math.max(last, at);
  return { messageCount: students + replies, lastMessageAt: last };
}

async function readProject(
  store: DocStore,
  projectId: string,
): Promise<{ project: Project; data: DocData } | null> {
  const data = await store.get(paths.project({ projectId }));
  return data ? { project: toProject(projectId, data), data } : null;
}

async function teamRow(store: DocStore, team: Team): Promise<AdminTeamRow> {
  const ref = { projectId: team.projectId };
  const read = team.projectId ? await readProject(store, team.projectId) : null;
  const project = read?.project ?? null;
  const cheap = read ? cheapActivity(read.project, read.data) : null;
  // Fallback for old projects (and for messages written outside a chat turn).
  const messages = read && !cheap ? await createMessageRepository(store).listAll(ref) : [];
  const messageCount = cheap ? cheap.messageCount : messages.length;
  const lastActivityAt = cheap
    ? cheap.lastMessageAt || team.createdAt
    : lastActivityOf(team, messages);
  return {
    teamId: team.id,
    projectId: team.projectId,
    name: team.name,
    passwordSet: team.passwordSet,
    memberNames: team.members.map((m) => m.name),
    members: team.members.map((m) => ({ uid: m.uid, name: m.name })),
    stage: project?.stage ?? "empathy",
    // Every message, an unanswered one too (project.messageCount alone counts finished turns).
    messageCount,
    shortcutRequests: project?.shortcutRequests ?? 0,
    lastActivityAt,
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

/** Messages with createdAt >= `from`, oldest first (one single-field range query). */
async function messagesFrom(store: DocStore, projectId: string, from: number): Promise<Message[]> {
  const rows = await store.list(paths.messages({ projectId }), {
    where: [{ field: "createdAt", op: ">=", value: from }],
  });
  return rows
    .map((row) => toMessage(row.id, row.data))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

/** Events with at >= `from`, oldest first. */
async function eventsFrom(store: DocStore, projectId: string, from: number): Promise<ProjectEvent[]> {
  const rows = await store.list(paths.events({ projectId }), {
    where: [{ field: "at", op: ">=", value: from }],
  });
  return rows
    .flatMap((row) => {
      const event = toProjectEvent(row.id, row.data);
      return event ? [event] : [];
    })
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

/**
 * Null when the team or its project does not exist. Without `since`: everything. With `since`
 * (epoch ms, the newest time the client already has): only messages and events from
 * `since - SINCE_OVERLAP_MS` on (the client merges them by id), plus the team, project and brief.
 * `project.messageCount` is then the total from the project fields (or, for an old project, what
 * was returned: the client recounts after merging).
 */
export async function buildTeamDetail(
  store: DocStore,
  teamId: string,
  since?: number,
): Promise<AdminTeamDetail | null> {
  const team = await createTeamRepository(store).get(teamId);
  if (!team || !team.projectId) return null;
  const ref = { projectId: team.projectId };
  const incremental = since !== undefined;
  const from = Math.max(0, (since ?? 0) - SINCE_OVERLAP_MS);
  const [read, messages, events, brief] = await Promise.all([
    readProject(store, team.projectId),
    incremental
      ? messagesFrom(store, team.projectId, from)
      : createMessageRepository(store).listAll(ref),
    incremental ? eventsFrom(store, team.projectId, from) : createEventRepository(store).list(ref),
    createBriefRepository(store).current(ref),
  ]);
  if (!read) return null;
  const { project } = read;
  const cheap = incremental ? cheapActivity(project, read.data) : null;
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
      messageCount: cheap ? cheap.messageCount : messages.length,
    },
    messages,
    events,
    brief,
  };
}
