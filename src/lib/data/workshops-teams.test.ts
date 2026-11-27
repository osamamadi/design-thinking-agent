import { describe, expect, it } from "vitest";
import { paths } from "./paths";
import { member, PASSWORD, setupRooms, teamIn, workshopIn } from "./room-fixture";
import { CodeSpaceExhaustedError } from "./workshops";

describe("workshop repository", () => {
  it("creates an open workshop with a unique 6-digit join code and finds it by that code", async () => {
    const ctx = setupRooms();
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
    const ctx = setupRooms({ randomValues: new Array(6 * 2).fill(0) });
    const a = await workshopIn(ctx, "A");
    const b = await workshopIn(ctx, "B");
    expect(a.joinCode).toBe("000000");
    expect(b.joinCode).not.toBe("000000");

    const always = setupRooms({ randomValues: new Array(6 * 20).fill(0) });
    await workshopIn(always);
    await expect(workshopIn(always)).rejects.toBeInstanceOf(CodeSpaceExhaustedError);
  });

  it("lists newest first and closes / reopens", async () => {
    const ctx = setupRooms();
    const a = await ctx.workshops.create({ name: "old", createdBy: "x", now: 1 });
    const b = await ctx.workshops.create({ name: "new", createdBy: "x", now: 2 });
    expect((await ctx.workshops.list()).map((w) => w.id)).toEqual([b.id, a.id]);
    expect(await ctx.workshops.setStatus(a.id, "closed")).toBe(true);
    expect((await ctx.workshops.get(a.id))?.status).toBe("closed");
    expect(await ctx.workshops.setStatus("missing", "closed")).toBe(false);
  });
});

describe("team repository: create (password rooms)", () => {
  it("writes the room, its project, its secret and its open summary entry together", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    expect(team).toMatchObject({
      workshopId: w.id,
      name: "Lions",
      passwordSet: true,
      memberIds: ["u1"],
      members: [member(1)],
      createdBy: "u1",
      createdAt: 200,
    });
    const db = ctx.store.dump();
    const teamDoc = db[paths.team(team.id)];
    expect(teamDoc).toMatchObject({ passwordSet: true });
    expect(Object.keys(teamDoc)).not.toContain("teamCode");
    expect(JSON.stringify(teamDoc)).not.toContain("scrypt$");
    expect(db[paths.roomSecret(team.id)]).toEqual({
      passwordHash: expect.stringMatching(/^scrypt\$/),
      updatedAt: 200,
    });
    expect(Object.keys(db).some((p) => p.startsWith("teamCodes/"))).toBe(false);
    expect(await ctx.projects.get({ projectId: team.projectId })).toMatchObject({
      teamId: team.id,
      workshopId: w.id,
      memberIds: ["u1"],
      title: "Lions",
      stage: "empathy",
    });
    expect(ctx.rooms(w.id)).toEqual({
      rooms: [{ id: team.id, name: "Lions", firstNames: ["Student1"], memberCount: 1, open: true }],
      updatedAt: 200,
    });
    expect(ctx.calls).toEqual({ hash: 1, verify: 0 });
  });

  it("passwords may repeat across rooms (no uniqueness) and each room has its own salt", async () => {
    const ctx = setupRooms({ real: true });
    const w = await workshopIn(ctx);
    const a = await teamIn(ctx, w.id, member(1));
    const b = await teamIn(ctx, w.id, member(2), "Tigers");
    const db = ctx.store.dump();
    const hashA = String(db[paths.roomSecret(a.id)].passwordHash);
    const hashB = String(db[paths.roomSecret(b.id)].passwordHash);
    expect(hashA).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(hashA).not.toBe(hashB);
    expect(hashA.split("$")[4]).not.toBe(hashB.split("$")[4]);
  });

  it("an invalid password is refused before anything is hashed or written", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const before = ctx.store.dump();
    for (const password of ["abc", "   abc   ", "x".repeat(65), ""]) {
      const input = { workshopId: w.id, name: "x", password, member: member(1), now: 1 };
      expect(await ctx.teams.create(input)).toEqual({ ok: false, code: "invalid_password" });
    }
    expect(ctx.store.dump()).toEqual(before);
    expect(ctx.calls.hash).toBe(0);
  });

  it("one room per workshop per student (no hashing for that); closed or unknown workshop", async () => {
    const ctx = setupRooms();
    const w1 = await workshopIn(ctx, "one");
    const w2 = await workshopIn(ctx, "two");
    await teamIn(ctx, w1.id, member(1));
    const input = { workshopId: w1.id, name: "x", password: PASSWORD, member: member(1), now: 900 };
    expect(await ctx.teams.create(input)).toEqual({ ok: false, code: "already_in_team" });
    expect(ctx.calls.hash).toBe(1);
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
    expect(Object.keys(ctx.store.dump()).filter((p) => p.startsWith("roomSecrets/"))).toHaveLength(
      2,
    );
  });

  it("rebuilds a missing (or pre-`open`) summary from the workshop's rooms inside the create", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const lions = await teamIn(ctx, w.id, member(1));
    await ctx.store.delete(paths.roomSummary(w.id)); // an old workshop without a summary
    const tigers = await teamIn(ctx, w.id, member(2), "Tigers");
    expect(ctx.rooms(w.id)?.rooms.map((r) => [r.id, r.open])).toEqual([
      [lions.id, true],
      [tigers.id, true],
    ]);
    // A v1 summary (no `open`) is not trusted: it is rebuilt from the teams.
    const v1Room = { id: lions.id, name: "Lions", firstNames: [], memberCount: 1 };
    await ctx.store.set(paths.roomSummary(w.id), { rooms: [v1Room], updatedAt: 1 });
    const bears = await teamIn(ctx, w.id, member(3), "Bears");
    expect(ctx.rooms(w.id)?.rooms.map((r) => r.id)).toEqual([lions.id, tigers.id, bears.id]);
  });
});
