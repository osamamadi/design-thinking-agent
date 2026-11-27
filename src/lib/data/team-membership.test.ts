// Leave, auto-delete, admin remove / move and the room summary doc (docs/rooms-contract.md).
import { describe, expect, it } from "vitest";
import type { Team, TeamMember } from "@/lib/types";
import { writeEvent } from "./events";
import { createMemoryStore } from "./memory-store";
import { createMessageRepository } from "./messages";
import { paths } from "./paths";
import { getRoomList, toRoomList } from "./rooms";
import { fakeScrypt } from "./room-fixture";
import { createTeamMembership } from "./team-membership";
import { createTeamRepository } from "./teams";
import { createWorkshopRepository } from "./workshops";

const member = (n: number): TeamMember => ({ uid: `u${n}`, name: `Kid${n} Last`, photoURL: null });

async function world() {
  const store = createMemoryStore();
  let next = 0;
  const newId = () => `id${String(++next).padStart(3, "0")}`;
  const workshops = createWorkshopRepository(store, { newId });
  const teams = createTeamRepository(store, { newId, hasher: fakeScrypt });
  const membership = createTeamMembership(store);
  const w = await workshops.create({ name: "Spring", createdBy: "admin", now: 1 });
  const other = await workshops.create({ name: "Other", createdBy: "admin", now: 2 });

  async function room(name: string, uids: number[], workshopId = w.id, now = 10): Promise<Team> {
    const password = "room-pass";
    const created = await teams.create({
      workshopId,
      name,
      password,
      member: member(uids[0]),
      now,
    });
    if (!created.ok) throw new Error(created.code);
    let team = created.team;
    for (const n of uids.slice(1)) {
      const joined = await teams.join({
        workshopId,
        teamId: team.id,
        password,
        member: member(n),
        now,
      });
      if (!joined.ok) throw new Error(joined.code);
      team = joined.team;
    }
    return team;
  }

  const say = (team: Team, uid: string) =>
    createMessageRepository(store).upsertStudent(
      { projectId: team.projectId },
      { id: `m_${uid}`, text: "hi", now: 20, authorUid: uid, authorName: uid },
    );
  const events = (team: Team, count: number) =>
    store.transaction(async (tx) => {
      for (let i = 0; i < count; i++) {
        writeEvent(tx, { projectId: team.projectId }, `e${i}`, {
          type: "stage_transition",
          at: 15 + i,
          authorUid: null,
          data: {},
        });
      }
    });
  const rooms = (workshopId = w.id) => {
    const data = store.dump()[paths.roomSummary(workshopId)];
    return data ? toRoomList(data) : null;
  };
  const docsOf = (team: Team) =>
    Object.keys(store.dump()).filter(
      (p) =>
        p === paths.team(team.id) ||
        p === paths.roomSecret(team.id) ||
        p.startsWith(paths.project(team)),
    );
  return { store, w, other, teams, membership, room, say, events, rooms, docsOf };
}

describe("leave", () => {
  it("removes the caller from team, project and summary; the room stays while others remain", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1, 2]);
    const left = await x.membership.leave({ workshopId: x.w.id, uid: "u1", now: 50 });
    expect(left).toMatchObject({ ok: true, team: { id: lions.id }, deleted: false });
    expect(await x.teams.get(lions.id)).toMatchObject({ memberIds: ["u2"], members: [member(2)] });
    expect(x.store.dump()[paths.project(lions)]).toMatchObject({ memberIds: ["u2"] });
    expect(x.rooms()).toEqual({
      rooms: [{ id: lions.id, name: "Lions", firstNames: ["Kid2"], memberCount: 1, open: true }],
      updatedAt: 50,
    });
    // The student can now open or join another room.
    expect((await x.room("Tigers", [1])).memberIds).toEqual(["u1"]);
  });

  it("not in a room of this workshop -> not_in_team", async () => {
    const x = await world();
    await x.room("Elsewhere", [1], x.other.id);
    expect(await x.membership.leave({ workshopId: x.w.id, uid: "u1", now: 50 })).toEqual({
      ok: false,
      code: "not_in_team",
    });
  });

  it("the last member leaving an empty room deletes team, project, ALL events, secret and entry", async () => {
    const x = await world();
    const keep = await x.room("Keep", [2]);
    const lions = await x.room("Lions", [1]);
    await x.events(lions, 40); // event-heavy, but no messages
    expect(x.docsOf(lions).length).toBe(43);
    expect(x.store.dump()[paths.roomSecret(lions.id)]).toBeDefined();
    const left = await x.membership.leave({ workshopId: x.w.id, uid: "u1", now: 60 });
    expect(left).toMatchObject({ ok: true, deleted: true, team: { id: lions.id } });
    expect(x.docsOf(lions)).toEqual([]);
    expect(x.rooms()?.rooms.map((r) => r.id)).toEqual([keep.id]);
  });

  it("a room with a message is never deleted: it stays with 0 members", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1]);
    await x.say(lions, "u1");
    const left = await x.membership.leave({ workshopId: x.w.id, uid: "u1", now: 60 });
    expect(left).toMatchObject({ ok: true, deleted: false });
    expect(await x.teams.get(lions.id)).toMatchObject({ memberIds: [], members: [] });
    expect(x.rooms()?.rooms).toEqual([
      { id: lions.id, name: "Lions", firstNames: [], memberCount: 0, open: true },
    ]);
  });
});

describe("admin remove / move", () => {
  it("remove: the member leaves; an empty room without messages is deleted", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1, 2]);
    const remove = (uid: string) => x.membership.removeMember({ teamId: lions.id, uid, now: 70 });
    expect(await remove("u9")).toEqual({ ok: false, code: "not_found" });
    expect(await remove("u1")).toEqual({ ok: true, deleted: false });
    expect(x.rooms()?.rooms[0]).toMatchObject({ firstNames: ["Kid2"], memberCount: 1, open: true });
    expect(await remove("u2")).toEqual({ ok: true, deleted: true });
    expect(x.docsOf(lions)).toEqual([]);
    expect(x.rooms()?.rooms).toEqual([]);
    expect(await x.membership.removeMember({ teamId: "missing", uid: "u1", now: 70 })).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("move: into another room of the same workshop, keeping order and the member's profile", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1, 2]);
    const tigers = await x.room("Tigers", [3]);
    const moved = await x.membership.moveMember({
      teamId: lions.id,
      uid: "u2",
      toTeamId: tigers.id,
      now: 80,
    });
    expect(moved).toEqual({ ok: true, deleted: false });
    expect(await x.teams.get(lions.id)).toMatchObject({ memberIds: ["u1"] });
    expect(await x.teams.get(tigers.id)).toMatchObject({
      memberIds: ["u3", "u2"],
      members: [member(3), member(2)],
    });
    expect(x.store.dump()[paths.project(tigers)]).toMatchObject({ memberIds: ["u3", "u2"] });
    expect(x.rooms()).toEqual({
      rooms: [
        { id: lions.id, name: "Lions", firstNames: ["Kid1"], memberCount: 1, open: true },
        { id: tigers.id, name: "Tigers", firstNames: ["Kid3", "Kid2"], memberCount: 2, open: true },
      ],
      updatedAt: 80,
    });
  });

  it("move: the last member out of an empty room deletes it", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1]);
    const tigers = await x.room("Tigers", [3]);
    await x.events(lions, 3);
    expect(
      await x.membership.moveMember({ teamId: lions.id, uid: "u1", toTeamId: tigers.id, now: 90 }),
    ).toEqual({ ok: true, deleted: true });
    expect(x.docsOf(lions)).toEqual([]);
    expect(x.rooms()?.rooms).toEqual([
      { id: tigers.id, name: "Tigers", firstNames: ["Kid3", "Kid1"], memberCount: 2, open: true },
    ]);
  });

  it("move: cap of 4, same workshop only, target exists, not already there", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1, 2]);
    const full = await x.room("Full", [3, 4, 5, 6]);
    const away = await x.room("Away", [7], x.other.id);
    const move = (uid: string, toTeamId: string) =>
      x.membership.moveMember({ teamId: lions.id, uid, toTeamId, now: 95 });
    const before = x.store.dump();
    expect(await move("u1", full.id)).toEqual({ ok: false, code: "team_full" });
    expect(await move("u1", away.id)).toEqual({ ok: false, code: "invalid_request" });
    expect(await move("u1", "missing")).toEqual({ ok: false, code: "not_found" });
    expect(await move("u9", full.id)).toEqual({ ok: false, code: "not_found" });
    expect(await move("u1", lions.id)).toEqual({ ok: false, code: "already_in_team" });
    expect(x.store.dump()).toEqual(before);
  });
});

describe("room summary doc", () => {
  it("GET rebuilds a missing summary once (oldest first, no secrets) and then serves it", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1, 2], x.w.id, 10);
    const tigers = await x.room("Tigers", [3], x.w.id, 20);
    await x.store.delete(paths.roomSummary(x.w.id));
    const list = await getRoomList(x.store, x.w.id, 500);
    expect(list).toEqual({
      rooms: [
        { id: lions.id, name: "Lions", firstNames: ["Kid1", "Kid2"], memberCount: 2, open: true },
        { id: tigers.id, name: "Tigers", firstNames: ["Kid3"], memberCount: 1, open: true },
      ],
      updatedAt: 500,
    });
    expect(x.rooms()).toEqual(list);
    expect(JSON.stringify(x.rooms())).not.toMatch(/scrypt|passwordHash|room-pass/);
    // Served from the doc now (not rebuilt again).
    expect((await getRoomList(x.store, x.w.id, 900)).updatedAt).toBe(500);
    // A workshop without rooms has an empty list.
    expect((await getRoomList(x.store, x.other.id, 5)).rooms).toEqual([]);
  });

  it("a missing summary is rebuilt inside a leave too", async () => {
    const x = await world();
    const lions = await x.room("Lions", [1, 2]);
    await x.store.delete(paths.roomSummary(x.w.id));
    await x.membership.leave({ workshopId: x.w.id, uid: "u2", now: 30 });
    expect(x.rooms()?.rooms).toEqual([
      { id: lions.id, name: "Lions", firstNames: ["Kid1"], memberCount: 1, open: true },
    ]);
  });
});
