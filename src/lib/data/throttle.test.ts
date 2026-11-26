import { describe, expect, it } from "vitest";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { beginAttempt, lockSeconds, throttled, throttleKeys } from "./throttle";

const KEY = throttleKeys.room("w1", "u1");

/** A wrong try at `now` (the attempt itself is a no-op that "fails"). */
const wrongTry = (store: ReturnType<typeof createMemoryStore>, now: number) =>
  throttled(
    store,
    KEY,
    now,
    async () => "wrong",
    () => true,
  );

describe("throttle", () => {
  it("lock lengths: free for 4 tries, then 60, 120, 240, 480, capped at 900 s", () => {
    expect([1, 2, 3, 4].map(lockSeconds)).toEqual([0, 0, 0, 0]);
    expect([5, 6, 7, 8, 9, 10, 20].map(lockSeconds)).toEqual([60, 120, 240, 480, 900, 900, 900]);
  });

  it("keys", () => {
    expect(throttleKeys.room("w1", "u1")).toBe("room_w1_u1");
    expect(throttleKeys.workshop("u1")).toBe("workshop_u1");
  });

  it("5 wrong tries lock for 60 s; a locked try never runs the check", async () => {
    const store = createMemoryStore();
    for (let i = 0; i < 4; i++) expect((await wrongTry(store, 1000)).locked).toBe(false);
    expect(await wrongTry(store, 1000)).toEqual({ locked: false, result: "wrong" }); // 5th runs
    let ran = false;
    const blocked = await throttled(
      store,
      KEY,
      31_000,
      async () => {
        ran = true;
        return "right";
      },
      () => false,
    );
    expect(blocked).toEqual({ locked: true, retryAfterSec: 30 });
    expect(ran).toBe(false);
    expect(store.dump()[paths.throttle(KEY)]).toMatchObject({ fails: 5, lockedUntil: 61_000 });
  });

  it("each further wrong try after an unlock doubles the lock, up to 900 s", async () => {
    const store = createMemoryStore();
    let now = 0;
    for (let i = 0; i < 5; i++) await wrongTry(store, now);
    const locks: number[] = [];
    for (let i = 0; i < 6; i++) {
      const doc = store.dump()[paths.throttle(KEY)];
      now = Number(doc.lockedUntil); // just unlocked
      await wrongTry(store, now);
      locks.push((Number(store.dump()[paths.throttle(KEY)].lockedUntil) - now) / 1000);
    }
    expect(locks).toEqual([120, 240, 480, 900, 900, 900]);
  });

  it("a right code resets the counter (the doc is deleted)", async () => {
    const store = createMemoryStore();
    for (let i = 0; i < 4; i++) await wrongTry(store, 0);
    const right = await throttled(
      store,
      KEY,
      0,
      async () => "ok",
      () => false,
    );
    expect(right).toEqual({ locked: false, result: "ok" });
    expect(store.dump()[paths.throttle(KEY)]).toBeUndefined();
    // Counting starts again: 4 more wrong tries are still free.
    for (let i = 0; i < 4; i++) await wrongTry(store, 0);
    expect(await beginAttempt(store, KEY, 0)).toEqual({ allowed: true });
  });

  it("parallel tries are counted up front, so at most 5 pass the gate", async () => {
    const store = createMemoryStore();
    const gates = [];
    for (let i = 0; i < 8; i++) gates.push(await beginAttempt(store, KEY, 0));
    expect(gates.filter((g) => g.allowed)).toHaveLength(5);
    expect(gates[5]).toEqual({ allowed: false, retryAfterSec: 60 });
  });

  it("keys are independent", async () => {
    const store = createMemoryStore();
    for (let i = 0; i < 5; i++) await wrongTry(store, 0);
    expect(await beginAttempt(store, throttleKeys.room("w2", "u1"), 0)).toEqual({ allowed: true });
    expect(await beginAttempt(store, throttleKeys.workshop("u1"), 0)).toEqual({ allowed: true });
  });
});
