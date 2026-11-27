// Room names are unique per workshop (docs/rooms-contract-update-2.md section 2).
import { describe, expect, it } from "vitest";
import type { PasswordHasher } from "./password";
import { paths } from "./paths";
import {
  countingHasher,
  fakeScrypt,
  member,
  PASSWORD,
  setupRooms,
  teamIn,
  workshopIn,
} from "./room-fixture";
import { isRoomNameTaken, roomNameKey } from "./room-name";
import { createTeamMembership } from "./team-membership";
import { createTeamRepository } from "./teams";

// Built from code points (no escapes in source): "é" composed vs "e" + combining acute.
const composed = `Caf${String.fromCodePoint(0xe9)}`;
const decomposed = `Caf${String.fromCodePoint(0x65, 0x301)}`;

describe("roomNameKey", () => {
  it("trims, collapses whitespace, NFC-normalises and case-folds", () => {
    expect(roomNameKey(" BEE ")).toBe("bee");
    expect(roomNameKey("Bee")).toBe(roomNameKey("bee"));
    expect(roomNameKey("Busy   \t Bees")).toBe("busy bees");
    expect(roomNameKey(composed)).toBe(roomNameKey(decomposed));
    expect(roomNameKey("אריות  הצפון ")).toBe("אריות הצפון");
    expect(roomNameKey("Bees")).not.toBe(roomNameKey("Bee"));
  });

  it("isRoomNameTaken compares keys", () => {
    expect(isRoomNameTaken(["Lions", "Tigers"], " lions")).toBe(true);
    expect(isRoomNameTaken(["Lions"], "Lion")).toBe(false);
    expect(isRoomNameTaken([], "Lions")).toBe(false);
  });
});

describe("team repository: unique room names", () => {
  it("refuses the same name in another case / spacing / NFC form, without hashing", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    await teamIn(ctx, w.id, member(1), "Lions");
    await teamIn(ctx, w.id, member(2), composed);
    expect(ctx.calls.hash).toBe(2);

    const variants: [number, string][] = [
      [3, "lions"],
      [4, "  LIONS  "],
      [5, "LiOnS"],
      [6, decomposed],
      [7, composed.toUpperCase()],
    ];
    for (const [n, name] of variants) {
      const result = await ctx.teams.create({
        workshopId: w.id,
        name,
        password: PASSWORD,
        member: member(n),
        now: 300,
      });
      expect(result, name).toEqual({ ok: false, code: "name_taken" });
    }
    expect(ctx.calls.hash).toBe(2); // no scrypt for a taken name
    expect(ctx.rooms(w.id)?.rooms.map((r) => r.name)).toEqual(["Lions", composed]);
  });

  it("allows the same name in another workshop", async () => {
    const ctx = setupRooms();
    const a = await workshopIn(ctx, "A");
    const b = await workshopIn(ctx, "B");
    await teamIn(ctx, a.id, member(1), "Lions");
    const other = await teamIn(ctx, b.id, member(2), "Lions");
    expect(other).toMatchObject({ workshopId: b.id, name: "Lions" });
  });

  it("a deleted room frees its name", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    await teamIn(ctx, w.id, member(1), "Lions");
    const left = await createTeamMembership(ctx.store).leave({
      workshopId: w.id,
      uid: "u1",
      now: 250,
    });
    expect(left).toMatchObject({ ok: true, deleted: true });
    const again = await teamIn(ctx, w.id, member(2), "lions");
    expect(again.name).toBe("lions");
  });

  it("works for an old workshop without a room summary doc (falls back to its teams)", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    await teamIn(ctx, w.id, member(1), "Lions");
    await ctx.store.delete(paths.roomSummary(w.id));
    const result = await ctx.teams.create({
      workshopId: w.id,
      name: "LIONS",
      password: PASSWORD,
      member: member(2),
      now: 300,
    });
    expect(result).toEqual({ ok: false, code: "name_taken" });
    expect(ctx.calls.hash).toBe(1);
  });

  it("re-checks inside the transaction: a room created while hashing wins the name", async () => {
    const ctx = setupRooms();
    const w = await workshopIn(ctx);
    let raced = false;
    // While the second student's password is hashed, a first student creates "Lions".
    const racing: PasswordHasher = {
      hash: async (password) => {
        if (!raced) {
          raced = true;
          await teamIn(ctx, w.id, member(1), "Lions");
        }
        return fakeScrypt.hash(password);
      },
      verify: fakeScrypt.verify,
    };
    const { hasher, calls } = countingHasher(racing);
    let next = 100;
    const teams = createTeamRepository(ctx.store, { newId: () => `race${++next}`, hasher });
    const result = await teams.create({
      workshopId: w.id,
      name: " lions",
      password: PASSWORD,
      member: member(2),
      now: 300,
    });
    expect(result).toEqual({ ok: false, code: "name_taken" });
    expect(calls.hash).toBe(1);
    const db = ctx.store.dump();
    expect(Object.keys(db).some((p) => p.includes("race"))).toBe(false); // nothing written
    expect(ctx.rooms(w.id)?.rooms.map((r) => r.name)).toEqual(["Lions"]);
  });
});
