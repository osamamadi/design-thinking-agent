// roomSummaries/{workshopId}: the room list of one workshop in ONE document, so the room-list
// screen costs one read per poll (docs/rooms-contract.md). Never carries a password or a hash.
// `open` = the room has a password (students can try to enter). Server only.
// Maintained incrementally inside the same transaction as every room mutation (create, join,
// leave, auto-delete, admin move / remove, set password): read it with the other reads (`readRooms`), write it
// with the other writes (`writeRooms`). A missing doc (an old workshop), or one written before
// rooms had `open`, is rebuilt from the
// workshop's teams, inside that transaction or on the first GET /api/rooms.
import type { RoomSummary, Team } from "@/lib/types";
import { isRecord, num, str, strings, toMillis } from "./convert";
import { toTeam } from "./convert-team";
import { paths } from "./paths";
import type { DocData, DocStore, StoreTransaction } from "./store";

export interface RoomList {
  rooms: RoomSummary[];
  updatedAt: number;
}

/** "Noa Levi" -> "Noa"; an empty name stays empty. */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? "";

export function roomOf(team: Pick<Team, "id" | "name" | "members" | "passwordSet">): RoomSummary {
  return {
    id: team.id,
    name: team.name,
    firstNames: team.members.map((m) => firstName(m.name)),
    memberCount: team.members.length,
    open: team.passwordSet,
  };
}

const byCreated = (a: Team, b: Team) => a.createdAt - b.createdAt || a.id.localeCompare(b.id);

/** The summary of these teams, oldest first. */
export function roomsOf(teams: Team[]): RoomSummary[] {
  return [...teams].sort(byCreated).map(roomOf);
}

/** Tolerant read of the stored doc. */
export function toRoomList(data: DocData): RoomList {
  const rooms = Array.isArray(data.rooms) ? data.rooms : [];
  return {
    rooms: rooms.flatMap((r): RoomSummary[] =>
      isRecord(r) && typeof r.id === "string"
        ? [
            {
              id: r.id,
              name: str(r.name),
              firstNames: strings(r.firstNames),
              memberCount: num(r.memberCount),
              open: r.open === true,
            },
          ]
        : [],
    ),
    updatedAt: toMillis(data.updatedAt),
  };
}

/** False for a missing doc or one written before rooms had `open` (it is rebuilt). */
export function isCurrentRoomList(data: DocData | null): data is DocData {
  if (!data || !Array.isArray(data.rooms)) return false;
  return data.rooms.every((r) => isRecord(r) && typeof r.open === "boolean");
}

/** Replaces the room in place (keeps the order) or appends it (a new room is the newest). */
export function upsertRoom(rooms: RoomSummary[], room: RoomSummary): RoomSummary[] {
  return rooms.some((r) => r.id === room.id)
    ? rooms.map((r) => (r.id === room.id ? room : r))
    : [...rooms, room];
}

export const dropRoom = (rooms: RoomSummary[], roomId: string): RoomSummary[] =>
  rooms.filter((r) => r.id !== roomId);

async function workshopTeams(tx: StoreTransaction, workshopId: string): Promise<Team[]> {
  const rows = await tx.list(paths.teams(), {
    where: [{ field: "workshopId", op: "==", value: workshopId }],
  });
  return rows.map((row) => toTeam(row.id, row.data));
}

/**
 * The current rooms (a transaction read). Rebuilt from `teams` (when the caller already listed
 * the workshop's teams in this transaction) or from a fresh list when the doc is missing.
 */
export async function readRooms(
  tx: StoreTransaction,
  workshopId: string,
  teams?: Team[],
): Promise<RoomSummary[]> {
  const data = await tx.get(paths.roomSummary(workshopId));
  if (isCurrentRoomList(data)) return toRoomList(data).rooms;
  return roomsOf(teams ?? (await workshopTeams(tx, workshopId)));
}

/** A transaction write: replaces the whole doc. */
export function writeRooms(
  tx: StoreTransaction,
  workshopId: string,
  rooms: RoomSummary[],
  now: number,
): void {
  tx.set(paths.roomSummary(workshopId), { rooms, updatedAt: now });
}

/** GET /api/rooms: one read; a missing (or pre-`open`) doc is rebuilt once from the teams. */
export async function getRoomList(
  store: DocStore,
  workshopId: string,
  now: number,
): Promise<RoomList> {
  const data = await store.get(paths.roomSummary(workshopId));
  if (isCurrentRoomList(data)) return toRoomList(data);
  return store.transaction(async (tx) => {
    const again = await tx.get(paths.roomSummary(workshopId));
    if (isCurrentRoomList(again)) return toRoomList(again);
    const rooms = roomsOf(await workshopTeams(tx, workshopId));
    writeRooms(tx, workshopId, rooms, now);
    return { rooms, updatedAt: now };
  });
}
