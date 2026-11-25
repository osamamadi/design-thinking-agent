import { describe, expect, it } from "vitest";
import type { TeamMember } from "@/lib/types";
import { createMemoryStore, type MemoryStore } from "./memory-store";
import { paths } from "./paths";
import { createProjectRepository } from "./projects";
import { createTeamRepository, MAX_TEAM_SIZE } from "./teams";
import { CodeSpaceExhaustedError, createWorkshopRepository } from "./workshops";

const member = (n: number): TeamMember => ({ uid: `u${n}`, name: `Student ${n}`, photoURL: null });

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
  return {
    store,
    workshops: createWorkshopRepository(store, options),
    teams: createTeamRepository(store, options),
    projects: createProjectRepository(store),
  };
}

async function workshopIn(ctx: ReturnType<typeof setup>, name = "Spring") {
  return ctx.workshops.create({ name, createdBy: "admin", now: 100 });
}

async function teamIn(ctx: ReturnType<typeof setup>, workshopId: string, creator = member(1)) {
  const result = await ctx.teams.create({ workshopId, name: "Lions", member: creator, now: 200 });
  if (!result.ok) throw new Error(result.code);
  return result.team;
}

describe("workshop repository", () => {
  it("creates an open workshop with a unique join code and finds it by that code", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    expect(w).toMatchObject({ name: "Spring", status: "open", createdBy: "admin", createdAt: 100 });
    expect(w.joinCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(ctx.store.dump()[paths.joinCode(w.joinCode)]).toEqual({ workshopId: w.id });
    const typed = `${w.joinCode.slice(0, 3).toLowerCase()}-${w.joinCode.slice(3)} `;
    expect(await ctx.workshops.findByJoinCode(typed)).toEqual(w);
    expect(await ctx.workshops.findByJoinCode("ZZZZZZ")).toBeNull();
    expect(await ctx.workshops.findByJoinCode("nope")).toBeNull();
  });

  it("retries on a code collision and gives up after 10 tries", async () => {
    const zeros = new Array(6 * 2).fill(0); // two workshops whose first code is AAAAAA
    const ctx = setup(zeros);
    const a = await workshopIn(ctx, "A");
    const b = await workshopIn(ctx, "B");
    expect(a.joinCode).toBe("AAAAAA");
    expect(b.joinCode).not.toBe("AAAAAA");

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

describe("team repository", () => {
  it("creating a team creates its project in the same write", async () => {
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
    expect(team.teamCode).toMatch(/^[A-Z2-9]{5}$/);
    expect(ctx.store.dump()[paths.teamCode(team.teamCode)]).toEqual({ teamId: team.id });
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
    expect((await ctx.projects.listForTeam(team.id)).map((p) => p.id)).toEqual([team.projectId]);
  });

  it("joins by team code (any case), keeping team and project members in sync", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    const joined = await ctx.teams.join({
      teamCode: ` ${team.teamCode.toLowerCase()} `,
      member: member(2),
    });
    expect(joined).toMatchObject({ ok: true, team: { memberIds: ["u1", "u2"] } });
    expect(await ctx.teams.get(team.id)).toMatchObject({
      memberIds: ["u1", "u2"],
      members: [member(1), member(2)],
    });
    expect((await ctx.projects.get({ projectId: team.projectId }))?.memberIds).toEqual([
      "u1",
      "u2",
    ]);
    // Idempotent: joining again is ok and adds nothing.
    expect(await ctx.teams.join({ teamCode: team.teamCode, member: member(2) })).toMatchObject({
      ok: true,
    });
    expect((await ctx.teams.get(team.id))?.memberIds).toEqual(["u1", "u2"]);
  });

  it(`refuses a member beyond ${MAX_TEAM_SIZE}`, async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    for (let n = 2; n <= MAX_TEAM_SIZE; n++) {
      expect((await ctx.teams.join({ teamCode: team.teamCode, member: member(n) })).ok).toBe(true);
    }
    expect(await ctx.teams.join({ teamCode: team.teamCode, member: member(9) })).toEqual({
      ok: false,
      code: "team_full",
    });
    expect((await ctx.teams.get(team.id))?.memberIds).toHaveLength(MAX_TEAM_SIZE);
    expect((await ctx.projects.get({ projectId: team.projectId }))?.memberIds).toHaveLength(
      MAX_TEAM_SIZE,
    );
  });

  it("one team per workshop per student (create and join), but other workshops are fine", async () => {
    const ctx = setup();
    const w1 = await workshopIn(ctx, "one");
    const w2 = await workshopIn(ctx, "two");
    const lions = await teamIn(ctx, w1.id, member(1));
    const tigers = await teamIn(ctx, w1.id, member(2));
    const again = await ctx.teams.create({
      workshopId: w1.id,
      name: "x",
      member: member(1),
      now: 1,
    });
    expect(again).toEqual({ ok: false, code: "already_in_team" });
    expect(await ctx.teams.join({ teamCode: tigers.teamCode, member: member(1) })).toEqual({
      ok: false,
      code: "already_in_team",
    });
    expect(
      (await ctx.teams.create({ workshopId: w2.id, name: "y", member: member(1), now: 300 })).ok,
    ).toBe(true);
    expect((await ctx.teams.listForUser("u1")).map((t) => t.workshopId)).toEqual([w1.id, w2.id]);
    expect((await ctx.teams.listForWorkshop(w1.id)).map((t) => t.id)).toEqual([
      lions.id,
      tigers.id,
    ]);
  });

  it("a closed workshop blocks new teams and joins, not existing members", async () => {
    const ctx = setup();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    await ctx.workshops.setStatus(w.id, "closed");
    expect(
      await ctx.teams.create({ workshopId: w.id, name: "x", member: member(5), now: 1 }),
    ).toEqual({
      ok: false,
      code: "workshop_closed",
    });
    expect(await ctx.teams.join({ teamCode: team.teamCode, member: member(5) })).toEqual({
      ok: false,
      code: "workshop_closed",
    });
    expect((await ctx.teams.join({ teamCode: team.teamCode, member: member(1) })).ok).toBe(true);
  });

  it("unknown workshop or team code -> not_found", async () => {
    const ctx = setup();
    expect(
      await ctx.teams.create({ workshopId: "nope", name: "x", member: member(1), now: 1 }),
    ).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await ctx.teams.join({ teamCode: "ZZZZZ", member: member(1) })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await ctx.teams.join({ teamCode: "bad!", member: member(1) })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await ctx.teams.findByCode("ZZZZZ")).toBeNull();
  });

  it("a taken team code is skipped inside the transaction", async () => {
    // Team 1 draws AAAAA; team 2 draws AAAAA first (taken), then a free code.
    const ctx = setup([...new Array(6).fill(1), ...new Array(10).fill(0)]);
    const w = await workshopIn(ctx);
    const first = await teamIn(ctx, w.id, member(1));
    const second = await teamIn(ctx, w.id, member(2));
    expect(first.teamCode).toBe("AAAAA");
    expect(second.teamCode).not.toBe("AAAAA");
    expect(await ctx.teams.findByCode(second.teamCode)).toMatchObject({ id: second.id });
    expect(
      Object.keys((ctx.store as MemoryStore).dump()).filter((p) => p.startsWith("teamCodes/")),
    ).toHaveLength(2);
  });
});
