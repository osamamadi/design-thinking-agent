// Joining a password room and setting its password (docs/rooms-contract.md v2).
import { describe, expect, it } from "vitest";
import { paths } from "./paths";
import { joinInput, member, PASSWORD, setupRooms, teamIn, workshopIn } from "./room-fixture";
import { MAX_TEAM_SIZE } from "./teams";
import { throttleKeys } from "./throttle";

/** A room migrated from v1: no password yet. */
async function notOpenRoom(ctx: ReturnType<typeof setupRooms>, workshopId: string) {
  const team = await teamIn(ctx, workshopId, member(1));
  await ctx.store.set(paths.team(team.id), { passwordSet: false }, { merge: true });
  await ctx.store.delete(paths.roomSecret(team.id));
  return team;
}

describe("team repository: join", () => {
  it("the right password joins (trim + NFC); team, project and summary stay in sync", async () => {
    const ctx = setupRooms({ real: true });
    const w = await workshopIn(ctx);
    const decomposed = `Cafe${String.fromCodePoint(0x301)} שלום`; // e + combining acute
    const composed = `Caf${String.fromCodePoint(0xe9)} שלום`; // precomposed e-acute
    expect(decomposed).not.toBe(composed);
    const team = await teamIn(ctx, w.id, member(1), "Lions", decomposed);
    const typed = `  ${composed} `; // the same password after NFC, with spaces
    const joined = await ctx.teams.join(joinInput(team, 2, { password: typed }));
    expect(joined).toMatchObject({ ok: true, team: { memberIds: ["u1", "u2"] } });
    expect(await ctx.teams.get(team.id)).toMatchObject({
      memberIds: ["u1", "u2"],
      members: [member(1), member(2)],
    });
    expect((await ctx.projects.get({ projectId: team.projectId }))?.memberIds).toEqual([
      "u1",
      "u2",
    ]);
    expect(ctx.rooms(w.id)?.rooms).toEqual([
      {
        id: team.id,
        name: "Lions",
        firstNames: ["Student1", "Student2"],
        memberCount: 2,
        open: true,
      },
    ]);
    // Idempotent, but a member still has to give the password.
    expect((await ctx.teams.join(joinInput(team, 2, { password: typed }))).ok).toBe(true);
    expect(await ctx.teams.join(joinInput(team, 2, { password: "wrong-one" }))).toEqual({
      ok: false,
      code: "wrong_password",
    });
    expect((await ctx.teams.get(team.id))?.memberIds).toEqual(["u1", "u2"]);
  });

  it("passwords are case-sensitive; a wrong one changes nothing but the throttle", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    const before = ctx.store.dump();
    expect(await ctx.teams.join(joinInput(team, 2, { password: PASSWORD.toLowerCase() }))).toEqual({
      ok: false,
      code: "wrong_password",
    });
    const after = ctx.store.dump();
    const key = paths.throttle(throttleKeys.room(w.id, "u2"));
    expect(after[key]).toMatchObject({ fails: 1 });
    delete after[key];
    expect(after).toEqual(before);
  });

  it("invalid_password before anything (not counted, no hashing)", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    for (const password of ["abc", "x".repeat(65), "  "]) {
      expect(await ctx.teams.join(joinInput(team, 2, { password }))).toEqual({
        ok: false,
        code: "invalid_password",
      });
    }
    expect(ctx.calls.verify).toBe(0);
    expect(ctx.store.dump()[paths.throttle(throttleKeys.room(w.id, "u2"))]).toBeUndefined();
  });

  it("not_found and room_not_open come before the throttle and before any hashing", async () => {
    const ctx = setupRooms();
    const w1 = await workshopIn(ctx, "one");
    const w2 = await workshopIn(ctx, "two");
    const elsewhere = await teamIn(ctx, w2.id, member(7));
    const closedRoom = await notOpenRoom(ctx, w1.id);
    expect(await ctx.teams.join(joinInput(elsewhere, 2, { workshopId: w1.id }))).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await ctx.teams.join(joinInput(elsewhere, 2, { teamId: "missing" }))).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await ctx.teams.join(joinInput(closedRoom, 2))).toEqual({
      ok: false,
      code: "room_not_open",
    });
    expect(ctx.calls.verify).toBe(0);
    expect(Object.keys(ctx.store.dump()).some((p) => p.startsWith("throttles/"))).toBe(false);
  });

  it(`full at ${MAX_TEAM_SIZE}: a wrong password is still wrong_password, the right one team_full`, async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    for (let n = 2; n <= MAX_TEAM_SIZE; n++) {
      expect((await ctx.teams.join(joinInput(team, n))).ok).toBe(true);
    }
    expect(await ctx.teams.join(joinInput(team, 9, { password: "nope-nope" }))).toEqual({
      ok: false,
      code: "wrong_password",
    });
    expect(await ctx.teams.join(joinInput(team, 9))).toEqual({ ok: false, code: "team_full" });
    expect((await ctx.teams.get(team.id))?.memberIds).toHaveLength(MAX_TEAM_SIZE);
    expect(ctx.rooms(w.id)?.rooms[0].memberCount).toBe(MAX_TEAM_SIZE);
  });

  it("already in another room; a closed workshop blocks newcomers only", async () => {
    const ctx = setupRooms();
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
  });

  it("a password changed between the check and the transaction is wrong_password", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    const verify = ctx.hasher.verify;
    ctx.hasher.verify = async (password, stored) => {
      const right = await verify(password, stored);
      await ctx.passwords.setForMember({
        workshopId: w.id,
        uid: "u1",
        password: "new-pass",
        now: 5,
      });
      return right;
    };
    expect(await ctx.teams.join(joinInput(team, 2))).toEqual({ ok: false, code: "wrong_password" });
    expect((await ctx.teams.get(team.id))?.memberIds).toEqual(["u1"]);
  });

  it("5 wrong tries lock the room throttle; while locked nothing is verified", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    const wrong = (now: number) =>
      ctx.teams.join(joinInput(team, 2, { password: "bad-pass", now }));
    for (let i = 0; i < 5; i++) expect((await wrong(1_000)).ok).toBe(false);
    expect(ctx.calls.verify).toBe(5);
    expect(await ctx.teams.join(joinInput(team, 2, { now: 2_000 }))).toEqual({
      ok: false,
      code: "too_many_attempts",
      retryAfterSec: 59,
    });
    expect(ctx.calls.verify).toBe(5); // a locked request costs no hashing
    // After the lock the right password works and resets the counter.
    expect((await ctx.teams.join(joinInput(team, 2, { now: 61_001 }))).ok).toBe(true);
    expect(ctx.store.dump()[paths.throttle(throttleKeys.room(w.id, "u2"))]).toBeUndefined();
  });
});

describe("room passwords: set by a member or the admin", () => {
  it("any member changes it (nobody is removed); the old password stops working", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await teamIn(ctx, w.id);
    await ctx.teams.join(joinInput(team, 2));
    const set = await ctx.passwords.setForMember({
      workshopId: w.id,
      uid: "u2",
      password: " fresh-one ",
      now: 400,
    });
    expect(set).toMatchObject({ ok: true, team: { id: team.id, memberIds: ["u1", "u2"] } });
    expect(ctx.store.dump()[paths.roomSecret(team.id)]).toMatchObject({ updatedAt: 400 });
    expect((await ctx.teams.join(joinInput(team, 3))).ok).toBe(false);
    expect((await ctx.teams.join(joinInput(team, 3, { password: "fresh-one" }))).ok).toBe(true);
  });

  it("a non-member is refused without hashing; an invalid password is invalid_password", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    await teamIn(ctx, w.id);
    const hashes = ctx.calls.hash;
    const input = { workshopId: w.id, uid: "u9", password: "long-enough", now: 1 };
    expect(await ctx.passwords.setForMember(input)).toEqual({ ok: false, code: "not_in_team" });
    expect(await ctx.passwords.setForMember({ ...input, uid: "u1", password: "abc" })).toEqual({
      ok: false,
      code: "invalid_password",
    });
    expect(ctx.calls.hash).toBe(hashes);
  });

  it("works on a not-open room: it opens (team flag + summary), then newcomers can join", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await notOpenRoom(ctx, w.id);
    await ctx.store.delete(paths.roomSummary(w.id));
    expect(ctx.rooms(w.id)).toBeNull();
    const set = await ctx.passwords.setForMember({
      workshopId: w.id,
      uid: "u1",
      password: "opened-1",
      now: 500,
    });
    expect(set.ok).toBe(true);
    expect(ctx.store.dump()[paths.team(team.id)]).toMatchObject({ passwordSet: true });
    expect(ctx.rooms(w.id)?.rooms).toEqual([
      { id: team.id, name: "Lions", firstNames: ["Student1"], memberCount: 1, open: true },
    ]);
    expect((await ctx.teams.join(joinInput(team, 2, { password: "opened-1" }))).ok).toBe(true);
  });

  it("the admin sets it for any room by id; unknown room is not_found", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    const team = await notOpenRoom(ctx, w.id);
    expect(await ctx.passwords.setForTeam({ teamId: "nope", password: "abcd", now: 1 })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await ctx.passwords.setForTeam({ teamId: team.id, password: "abc", now: 1 })).toEqual({
      ok: false,
      code: "invalid_password",
    });
    const set = await ctx.passwords.setForTeam({ teamId: team.id, password: "admin-pw", now: 9 });
    expect(set).toMatchObject({ ok: true, team: { passwordSet: true } });
    expect(ctx.rooms(w.id)?.rooms[0].open).toBe(true);
    expect((await ctx.teams.join(joinInput(team, 2, { password: "admin-pw" }))).ok).toBe(true);
  });
});
