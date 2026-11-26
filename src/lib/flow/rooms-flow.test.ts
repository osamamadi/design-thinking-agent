// Rooms through the flow actions (docs/rooms-contract.md): throttled workshop / room codes,
// leave with auto-delete, GET /api/rooms, and the JSON shape of a throttled answer.
import { describe, expect, it } from "vitest";
import type { Caller } from "@/lib/auth/session";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { throttleKeys } from "@/lib/data/throttle";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { joinWorkshop, listRooms, runTeamAction, type FlowDeps } from "./actions";
import { flowJson } from "./server";

const student = (n: number): Caller => ({
  uid: `u${n}`,
  role: "student",
  realRole: "student",
  name: `Student${n} Family`,
  email: `s${n}@example.com`,
  photoURL: null,
});
const admin: Caller = { ...student(9), role: "admin", realRole: "admin" };

async function world() {
  const store = createMemoryStore();
  let id = 0;
  let clock = 1000;
  const deps: FlowDeps = { store, now: () => clock, newId: () => `id${++id}` };
  const open = await createWorkshopRepository(store).create({
    name: "Spring",
    createdBy: "admin",
    now: 1,
  });
  const wrongJoinCode = open.joinCode === "999999" ? "999998" : "999999";
  return {
    store,
    deps,
    open,
    wrongJoinCode,
    setClock: (ms: number) => (clock = ms),
    enter: (n: number) => joinWorkshop(deps, student(n), { joinCode: open.joinCode }),
  };
}

describe("workshop join code throttle", () => {
  it("5 wrong codes lock the student; a locked try is refused even with the right code", async () => {
    const w = await world();
    for (let i = 0; i < 5; i++) {
      expect(await joinWorkshop(w.deps, student(1), { joinCode: w.wrongJoinCode })).toEqual({
        ok: false,
        code: "not_found",
      });
    }
    expect(await w.enter(1)).toEqual({ ok: false, code: "too_many_attempts", retryAfterSec: 60 });
    expect(w.store.dump()[paths.user("u1")]).toBeUndefined();
    // Other students are not affected.
    expect((await w.enter(2)).ok).toBe(true);
    // After the lock the right code works and resets the counter.
    w.setClock(1000 + 60_000);
    expect((await w.enter(1)).ok).toBe(true);
    expect(w.store.dump()[paths.throttle(throttleKeys.workshop("u1"))]).toBeUndefined();
  });

  it("malformed codes are invalid_request and not counted; admins are forbidden", async () => {
    const w = await world();
    for (let i = 0; i < 8; i++) {
      expect(await joinWorkshop(w.deps, student(1), { joinCode: "12ab" })).toEqual({
        ok: false,
        code: "invalid_request",
      });
    }
    expect(w.store.dump()[paths.throttle(throttleKeys.workshop("u1"))]).toBeUndefined();
    expect((await w.enter(1)).ok).toBe(true);
    expect(await joinWorkshop(w.deps, admin, { joinCode: w.open.joinCode })).toEqual({
      ok: false,
      code: "forbidden",
    });
  });
});

describe("room code throttle", () => {
  it("5 wrong room codes lock joining rooms of this workshop for 60 s", async () => {
    const w = await world();
    await w.enter(1);
    await w.enter(2);
    const created = await runTeamAction(w.deps, student(1), { action: "create", name: "Lions" });
    if (!created.ok) throw new Error(created.code);
    const wrong = created.teamCode === "9999" ? "1111" : "9999";
    const join = (teamCode: string) =>
      runTeamAction(w.deps, student(2), { action: "join", teamId: created.teamId, teamCode });
    for (let i = 0; i < 4; i++)
      expect(await join(wrong)).toEqual({ ok: false, code: "wrong_code" });
    // An unknown room counts as a wrong try too.
    expect(
      await runTeamAction(w.deps, student(2), { action: "join", teamId: "nope", teamCode: wrong }),
    ).toEqual({ ok: false, code: "not_found" });
    expect(await join(created.teamCode)).toEqual({
      ok: false,
      code: "too_many_attempts",
      retryAfterSec: 60,
    });
    w.setClock(1000 + 30_000);
    expect(await join(created.teamCode)).toMatchObject({ retryAfterSec: 30 });
    w.setClock(1000 + 60_000);
    expect(await join(created.teamCode)).toEqual(created);
    const key = throttleKeys.room(w.open.id, "u2");
    expect(w.store.dump()[paths.throttle(key)]).toBeUndefined();
  });
});

describe("leave and the room list", () => {
  it("rooms list (no codes) -> leave -> auto-delete; students only; needs a workshop", async () => {
    const w = await world();
    expect(await listRooms(w.deps, student(1))).toEqual({ ok: false, code: "no_workshop" });
    expect(await listRooms(w.deps, admin)).toEqual({ ok: false, code: "forbidden" });
    await w.enter(1);
    expect(await listRooms(w.deps, student(1))).toEqual({ ok: true, rooms: [], updatedAt: 1000 });

    const created = await runTeamAction(w.deps, student(1), { action: "create", name: "Lions" });
    if (!created.ok) throw new Error(created.code);
    const listed = await listRooms(w.deps, student(1));
    expect(listed).toMatchObject({
      ok: true,
      rooms: [{ id: created.teamId, name: "Lions", firstNames: ["Student1"], memberCount: 1 }],
    });
    expect(JSON.stringify(listed)).not.toContain(`"${created.teamCode}"`);

    const left = await runTeamAction(w.deps, student(1), { action: "leave" });
    expect(left).toEqual({ ...created, deleted: true });
    expect(w.store.dump()[paths.team(created.teamId)]).toBeUndefined();
    expect(w.store.dump()[paths.project(created)]).toBeUndefined();
    expect(await listRooms(w.deps, student(1))).toMatchObject({ ok: true, rooms: [] });
    expect(await runTeamAction(w.deps, student(1), { action: "leave" })).toEqual({
      ok: false,
      code: "not_in_team",
    });
  });
});

describe("flowJson", () => {
  it("a throttled answer carries retryAfterSec, status 429 and Retry-After", async () => {
    const response = flowJson({ ok: false, code: "too_many_attempts", retryAfterSec: 42 });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      ok: false,
      code: "too_many_attempts",
      retryAfterSec: 42,
    });
    expect(flowJson({ ok: false, code: "wrong_code" }).headers.get("Retry-After")).toBeNull();
  });
});
