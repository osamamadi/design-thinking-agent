// Taking a student out of a room (server only, docs/rooms-contract.md): a student leaving, and
// the admin remove / move. Each runs in ONE transaction together with the room summary update.
// Auto-delete: when a room has 0 members afterwards AND its project has no messages, the same
// transaction deletes the team doc, the project doc, EVERY doc of the project's `events`
// subcollection (Firestore never deletes subcollections by itself) and the room's
// roomSecrets doc. A room with at least one
// message, or with a saved project brief, is never deleted automatically (it stays with 0/4).
// A student cannot leave once the workshop is closed (`workshop_closed`); the admin remove / move
// keep working after a close (the admin may need them before reopening).
import type { Team, TeamMember } from "@/lib/types";
import { toBriefPointer } from "./convert-brief";
import { toTeam } from "./convert-team";
import { paths } from "./paths";
import { dropRoom, readRooms, roomOf, upsertRoom, writeRooms } from "./rooms";
import type { DocStore, StoreTransaction } from "./store";
import { MAX_TEAM_SIZE, memberDoc, teamsOfUser } from "./teams";
import { isWorkshopClosed } from "./workshops";

export type LeaveResult =
  | { ok: true; team: Team; deleted: boolean }
  | { ok: false; code: "not_in_team" | "workshop_closed" };
export type RemoveResult = { ok: true; deleted: boolean } | { ok: false; code: "not_found" };
export type MoveResult =
  | { ok: true; deleted: boolean }
  | { ok: false; code: "not_found" | "invalid_request" | "team_full" | "already_in_team" };

export interface TeamMembership {
  /** The caller leaves their room of `workshopId`. */
  leave(input: { workshopId: string; uid: string; now: number }): Promise<LeaveResult>;
  /** Admin: no password, no throttle. */
  removeMember(input: { teamId: string; uid: string; now: number }): Promise<RemoveResult>;
  /** Admin: into another room of the SAME workshop; the limit of 4 still applies. */
  moveMember(input: {
    teamId: string;
    uid: string;
    toTeamId: string;
    now: number;
  }): Promise<MoveResult>;
}

/** What taking `uid` out of `team` will write; every read happens here (before any write). */
interface Removal {
  team: Team;
  /** The team after the removal. */
  remaining: Team;
  projectExists: boolean;
  /** Empty + no messages: delete team, project and these events. */
  deleteRoom: boolean;
  eventIds: string[];
}

async function readRemoval(tx: StoreTransaction, team: Team, uid: string): Promise<Removal> {
  const remaining = {
    ...team,
    memberIds: team.memberIds.filter((id) => id !== uid),
    members: team.members.filter((m) => m.uid !== uid),
  };
  const ref = { projectId: team.projectId };
  const projectData = team.projectId ? await tx.get(paths.project(ref)) : null;
  const projectExists = Boolean(projectData);
  let deleteRoom = false;
  let eventIds: string[] = [];
  if (remaining.memberIds.length === 0) {
    // A saved brief is the team's work too: such a room is kept, like a room with messages.
    const hasBrief = projectData !== null && toBriefPointer(projectData.brief) !== null;
    const hasMessages =
      projectExists && (await tx.list(paths.messages(ref), { limit: 1 })).length > 0;
    if (!hasMessages && !hasBrief) {
      deleteRoom = true;
      if (projectExists) eventIds = (await tx.list(paths.events(ref))).map((row) => row.id);
    }
  }
  return { team, remaining, projectExists, deleteRoom, eventIds };
}

function writeRemoval(tx: StoreTransaction, removal: Removal): void {
  const { team, remaining } = removal;
  const ref = { projectId: team.projectId };
  if (removal.deleteRoom) {
    for (const id of removal.eventIds) tx.delete(paths.event(ref, id));
    if (removal.projectExists) tx.delete(paths.project(ref));
    tx.delete(paths.team(team.id));
    tx.delete(paths.roomSecret(team.id));
    return;
  }
  const { memberIds } = remaining;
  tx.set(
    paths.team(team.id),
    { memberIds, members: remaining.members.map(memberDoc) },
    { merge: true },
  );
  if (removal.projectExists) tx.set(paths.project(ref), { memberIds }, { merge: true });
}

const summaryAfter = (rooms: ReturnType<typeof roomOf>[], removal: Removal) =>
  removal.deleteRoom
    ? dropRoom(rooms, removal.team.id)
    : upsertRoom(rooms, roomOf(removal.remaining));

async function readTeam(tx: StoreTransaction, teamId: string): Promise<Team | null> {
  const data = await tx.get(paths.team(teamId));
  return data ? toTeam(teamId, data) : null;
}

export function createTeamMembership(store: DocStore): TeamMembership {
  return {
    leave({ workshopId, uid, now }) {
      return store.transaction(async (tx): Promise<LeaveResult> => {
        const [mine, workshopData] = await Promise.all([
          teamsOfUser(tx, uid),
          tx.get(paths.workshop(workshopId)),
        ]);
        const team = mine.find((t) => t.workshopId === workshopId);
        if (!team) return { ok: false, code: "not_in_team" };
        // Same check as chat: the team's copy OR the workshop doc, inside this transaction.
        if (isWorkshopClosed({ workshopClosed: team.workshopClosed }, workshopData)) {
          return { ok: false, code: "workshop_closed" };
        }
        const removal = await readRemoval(tx, team, uid);
        const rooms = await readRooms(tx, workshopId);
        writeRemoval(tx, removal);
        writeRooms(tx, workshopId, summaryAfter(rooms, removal), now);
        return { ok: true, team, deleted: removal.deleteRoom };
      });
    },

    removeMember({ teamId, uid, now }) {
      return store.transaction(async (tx): Promise<RemoveResult> => {
        const team = await readTeam(tx, teamId);
        if (!team || !team.memberIds.includes(uid)) return { ok: false, code: "not_found" };
        const removal = await readRemoval(tx, team, uid);
        const rooms = await readRooms(tx, team.workshopId);
        writeRemoval(tx, removal);
        writeRooms(tx, team.workshopId, summaryAfter(rooms, removal), now);
        return { ok: true, deleted: removal.deleteRoom };
      });
    },

    moveMember({ teamId, uid, toTeamId, now }) {
      return store.transaction(async (tx): Promise<MoveResult> => {
        const [team, target] = await Promise.all([readTeam(tx, teamId), readTeam(tx, toTeamId)]);
        if (!team || !target || !team.memberIds.includes(uid)) {
          return { ok: false, code: "not_found" };
        }
        if (target.workshopId !== team.workshopId) return { ok: false, code: "invalid_request" };
        if (target.id === team.id || target.memberIds.includes(uid)) {
          return { ok: false, code: "already_in_team" };
        }
        if (target.memberIds.length >= MAX_TEAM_SIZE) return { ok: false, code: "team_full" };

        const targetRef = { projectId: target.projectId };
        const [removal, targetProject, rooms] = await Promise.all([
          readRemoval(tx, team, uid),
          target.projectId ? tx.get(paths.project(targetRef)) : Promise.resolve(null),
          readRooms(tx, team.workshopId),
        ]);
        const fallback: TeamMember = { uid, name: "", photoURL: null };
        const moving = team.members.find((m) => m.uid === uid) ?? fallback;
        const joined = {
          ...target,
          memberIds: [...target.memberIds, uid],
          members: [...target.members, moving],
        };

        writeRemoval(tx, removal);
        tx.set(
          paths.team(target.id),
          { memberIds: joined.memberIds, members: joined.members.map(memberDoc) },
          { merge: true },
        );
        if (targetProject) {
          tx.set(paths.project(targetRef), { memberIds: joined.memberIds }, { merge: true });
        }
        const after = upsertRoom(summaryAfter(rooms, removal), roomOf(joined));
        writeRooms(tx, team.workshopId, after, now);
        return { ok: true, deleted: removal.deleteRoom };
      });
    },
  };
}
