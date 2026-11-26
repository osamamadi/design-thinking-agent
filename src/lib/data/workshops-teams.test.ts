import { describe, expect, it } from "vitest";
import type { TeamMember } from "@/lib/types";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { createProjectRepository } from "./projects";
import { toRoomList } from "./rooms";
import { createTeamRepository, MAX_TEAM_SIZE, type JoinTeamInput } from "./teams";
import { CodeSpaceExhaustedError, createWorkshopRepository } from "./workshops";

const member = (n: number): TeamMember => ({
  uid: `u${n}`,
  name: `Student${n} Family`,
  photoURL: null,
});

/** Deterministic ids and a scripted random source (each code uses `length` draws). */
function setup(randomValues: number[] = []) {
  const store = createMemoryStore();
  let next = 0;
  let draw = 0;
  const options = {
    newId: () => `id${++next}`,
    random: (max: number) =>
      draw < randomValues.length ? randomValues[draw++] : (draw++ * 7) % max,
  };
  const teams = createTeamRepository(store, options);
  return {
    store,
    workshops: createWorkshopRepository(store, options),
    teams,
    projects: createProjectRepository(store),
    rooms: (workshopId: string) => {
      const data = store.dump()[paths.roomSummary(workshopId)];
      return data ? toRoomList(data) : null;
    },
  };
}
type Ctx = ReturnType<typeof setup>;

async function workshopIn(ctx: Ctx, name = "Spring") {
  return ctx.workshops.create({ name, createdBy: "admin", now: 100 });
}

async function teamIn(ctx: Ctx, workshopId: string, creator = member(1), name = "Lions") {
  const result = await ctx.teams.create({ workshopId, name, member: creator, now: 200 });
  if (!result.ok) throw new Error(result.code);
  return result.team;
}

const joinInput = (
  team: { id: string; workshopId: string; teamCode: string },
  n: number,
  over: Partial<JoinTeamInput> = {},
): JoinTeamInput => ({
  workshopId: team.workshopId,
  teamId: team.id,
  teamCode: team.teamCode,
  member: member(n),
  now: 300,
  ...over,
});

describe("workshop repository", () => {
  it("creates an open workshop with a unique 6-digit join code and finds it by that code", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    expect(w).toMatchObject({ name: "Spring", status: "open", createdBy: "admin", createdAt: 100 });
    expect(w.joinCode).toMatch(/^[0-9]{6}$/);
    expect(ctx.store.dump()[paths.joinCode(w.joinCode)]).toEqual({ workshopId: w.id });
    const typed = ` ${w.joinCode.slice(0, 3)}-${w.joinCode.slice(3)} `;
    expect(await ctx.workshops.findByJoinCode(typed)).toEqual(w);
    const arabic = Array.from(w.joinCode, (d) => String.fromCodePoint(0x0660 + Number(d)));
    expect(await ctx.workshops.findByJoinCode(arabic.join(""))).toEqual(w);
    expect(await ctx.workshops.findByJoinCode("ZZZZZZ")).toBeNull();
    expect(await ctx.workshops.findByJoinCode("12345")).toBeNull();
  });

  it("retries on a code collision (leading zeros are fine) and gives up after 10 tries", async () => {
    const ctx = setup(new Array(6 * 2).fill(0)); // two workshops whose first code is 000000
    const a = await workshopIn(ctx, "A");
    const b = await workshopIn(ctx, "B");
    expect(a.joinCode).toBe("000000");
    expect(b.joinCode).not.toBe("000000");

    const always = setup(new Array(6 * 20).fill(0));
    await workshopIn(always);
    await expect(workshopIn(always)).rejects.toBeInstanceOf(CodeSpaceExhaustedError);
  });

  it("lists newest first and closes / reopens", async () => {
    const ctx = setup();
    const a = await ctx.workshops.create({ name: "old", createdBy: "x", now: 1 });
    const b = await ctx.workshops.create({ name: "new", createdBy: "x", now: 2 });
    expect((await ctx.workshops.list()).map((w) => w.id)).toEqual([b.id, a.id]);
    expect(await ctx.workshops.setStatus(a.id, "closed")).toBe(true);
    expect((await ctx.workshops.get(a.id))?.status).toBe("closed");
    expect(await ctx.workshops.setStatus("missing", "closed")).toBe(false);
  });
});

describe("team repository: create", () => {
  it("creates the room, its project and its summary entry in one write", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    expect(team).toMatchObject({
      workshopId: w.id,
      name: "Lions",
      memberIds: ["u1"],
      members: [member(1)],
      createdBy: "u1",
      createdAt: 200,
    });
    expect(team.teamCode).toMatch(/^[0-9]{4}$/);
    expect(ctx.store.dump()[paths.team(team.id)]).toMatchObject({ teamCode: team.teamCode });
    expect(Object.keys(ctx.store.dump()).some((p) => p.startsWith("teamCodes/"))).toBe(false);
    const project = await ctx.projects.get({ projectId: team.projectId });
    expect(project).toMatchObject({
      teamId: team.id,
      workshopId: w.id,
      memberIds: ["u1"],
      title: "Lions",
      stage: "empathy",
      replyInProgress: null,
      memberActivity: {},
    });
    expect(ctx.rooms(w.id)).toEqual({
      rooms: [{ id: team.id, name: "Lions", firstNames: ["Student1"], memberCount: 1 }],
      updatedAt: 200,
    });
  });

  it("room codes are unique within a workshop, not across workshops", async () => {
    // Room 1 draws 0000; room 2 (same workshop) draws 0000 first (taken), then a free code;
    // room 3 (another workshop) may reuse 0000.
    const workshopDraws = [...new Array(6).fill(1), ...new Array(6).fill(2)];
    const ctx = setup([...workshopDraws, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 0, 0, 0, 0]);
    const w1 = await workshopIn(ctx, "one");
    const w2 = await workshopIn(ctx, "two");
    const first = await teamIn(ctx, w1.id, member(1));
    const second = await teamIn(ctx, w1.id, member(2), "Tigers");
    const elsewhere = await teamIn(ctx, w2.id, member(3), "Bears");
    expect(first.teamCode).toBe("0000");
    expect(second.teamCode).toBe("5555");
    expect(elsewhere.teamCode).toBe("0000");
    expect(ctx.rooms(w1.id)?.rooms.map((r) => r.name)).toEqual(["Lions", "Tigers"]);
    expect(ctx.rooms(w2.id)?.rooms.map((r) => r.name)).toEqual(["Bears"]);
  });

  it("gives up when no free room code is found", async () => {
    const ctx = setup([...new Array(6).fill(1), ...new Array(4 * 20).fill(0)]);
    const w = await workshopIn(ctx);
    await teamIn(ctx, w.id, member(1));
    await expect(teamIn(ctx, w.id, member(2))).rejects.toBeInstanceOf(CodeSpaceExhaustedError);
  });

  it("one room per workshop per student; closed or unknown workshop", async () => {
    const ctx = setup();
    const w1 = await workshopIn(ctx, "one");
    const w2 = await workshopIn(ctx, "two");
    await teamIn(ctx, w1.id, member(1));
    const input = { workshopId: w1.id, name: "x", member: member(1), now: 900 };
    expect(await ctx.teams.create(input)).toEqual({ ok: false, code: "already_in_team" });
    expect((await ctx.teams.create({ ...input, workshopId: w2.id })).ok).toBe(true);
    expect((await ctx.teams.listForUser("u1")).map((t) => t.workshopId)).toEqual([w1.id, w2.id]);
    await ctx.workshops.setStatus(w1.id, "closed");
    expect(await ctx.teams.create({ ...input, member: member(5) })).toEqual({
      ok: false,
      code: "workshop_closed",
    });
    expect(await ctx.teams.create({ ...input, workshopId: "nope" })).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("rebuilds a missing summary from the workshop's rooms inside the create", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const lions = await teamIn(ctx, w.id, member(1));
    await ctx.store.delete(paths.roomSummary(w.id)); // an old workshop without a summary
    const tigers = await teamIn(ctx, w.id, member(2), "Tigers");
    expect(ctx.rooms(w.id)?.rooms.map((r) => r.id)).toEqual([lions.id, tigers.id]);
  });
});

describe("team repository: join (locked rooms)", () => {
  it("the right code (typed loosely) joins; team, project and summary stay in sync", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    const typed = ` ${team.teamCode.slice(0, 2)}-${team.teamCode.slice(2)} `;
    const joined = await ctx.teams.join(joinInput(team, 2, { teamCode: typed }));
    expect(joined).toMatchObject({ ok: true, team: { memberIds: ["u1", "u2"] } });
    expect(await ctx.teams.get(team.id)).toMatchObject({
      memberIds: ["u1", "u2"],
      members: [member(1), member(2)],
    });
    expect((await ctx.projects.get({ projectId: team.projectId }))?.memberIds).toEqual([
      "u1",
      "u2",
    ]);
    expect(ctx.rooms(w.id)).toEqual({
      rooms: [{ id: team.id, name: "Lions", firstNames: ["Student1", "Student2"], memberCount: 2 }],
      updatedAt: 300,
    });
    // Idempotent: joining again is ok and adds nothing.
    expect((await ctx.teams.join(joinInput(team, 2))).ok).toBe(true);
    expect((await ctx.teams.get(team.id))?.memberIds).toEqual(["u1", "u2"]);
  });

  it("a wrong or malformed code is wrong_code and changes nothing", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    const wrong = team.teamCode === "9999" ? "1111" : "9999";
    const before = ctx.store.dump();
    for (const teamCode of [wrong, "12", "abcd", ""]) {
      expect(await ctx.teams.join(joinInput(team, 2, { teamCode }))).toEqual({
        ok: false,
        code: "wrong_code",
      });
    }
    expect(ctx.store.dump()).toEqual(before);
  });

  it(`full at ${MAX_TEAM_SIZE}: a wrong code is still wrong_code, the right one team_full`, async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    for (let n = 2; n <= MAX_TEAM_SIZE; n++) {
      expect((await ctx.teams.join(joinInput(team, n))).ok).toBe(true);
    }
    const wrong = team.teamCode === "9999" ? "1111" : "9999";
    expect(await ctx.teams.join(joinInput(team, 9, { teamCode: wrong }))).toEqual({
      ok: false,
      code: "wrong_code",
    });
    expect(await ctx.teams.join(joinInput(team, 9))).toEqual({ ok: false, code: "team_full" });
    expect((await ctx.teams.get(team.id))?.memberIds).toHaveLength(MAX_TEAM_SIZE);
    expect(ctx.rooms(w.id)?.rooms[0].memberCount).toBe(MAX_TEAM_SIZE);
  });

  it("a room of another workshop or an unknown room is not_found", async () => {
    const ctx = setup();
    const w1 = await workshopIn(ctx, "one");
    const w2 = await workshopIn(ctx, "two");
    const team = await teamIn(ctx, w2.id);
    expect(await ctx.teams.join(joinInput(team, 2, { workshopId: w1.id }))).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await ctx.teams.join(joinInput(team, 2, { teamId: "missing" }))).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("already in another room of the workshop; a closed workshop blocks newcomers only", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const lions = await teamIn(ctx, w.id, member(1));
    const tigers = await teamIn(ctx, w.id, member(2), "Tigers");
    expect(await ctx.teams.join(joinInput(tigers, 1))).toEqual({
      ok: false,
      code: "already_in_team",
    });
    await ctx.workshops.setStatus(w.id, "closed");
    expect(await ctx.teams.join(joinInput(lions, 5))).toEqual({
      ok: false,
      code: "workshop_closed",
    });
    expect((await ctx.teams.join(joinInput(lions, 1))).ok).toBe(true);
    expect((await ctx.teams.listForWorkshop(w.id)).map((t) => t.id)).toEqual([lions.id, tigers.id]);
  });
});
