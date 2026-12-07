// scripts/sync-workshop-closed.mjs against the memory store (it never touches Firebase here).
import { describe, expect, it } from "vitest";
import { applySync, planSync, readState } from "../../../scripts/sync-workshop-closed.mjs";
import { toTeam } from "./convert-team";
import { createMemoryStore } from "./memory-store";

/** Two closed workshops from before the flag, one open one with a stale flag. */
function oldWorld() {
  return createMemoryStore({
    "workshops/w1": { name: "Spring", status: "closed", createdAt: 1 },
    "workshops/w2": { name: "Summer", status: "open", createdAt: 2 },
    "workshops/w3": { name: "Autumn", status: "closed", createdAt: 3 },
    "teams/t1": { workshopId: "w1", name: "Lions", memberIds: ["u1"], createdAt: 10 },
    "teams/t2": { workshopId: "w1", name: "Tigers", memberIds: ["u2"], workshopClosed: true },
    "teams/t3": { workshopId: "w2", name: "Bears", memberIds: ["u3"] },
    "teams/t4": { workshopId: "w2", name: "Stale", memberIds: [], workshopClosed: true },
    "teams/t5": { workshopId: "w3", name: "Owls", memberIds: ["u5"], dailyReplies: { day: "x", count: 3 } },
    "teams/t6": { workshopId: "gone", name: "Orphan", memberIds: [] },
  });
}

type Planned = { id: string; workshopClosed: boolean };

describe("sync-workshop-closed", () => {
  it("plans the flag for teams of closed workshops and repairs stale ones", async () => {
    const plan: Planned[] = planSync(await readState(oldWorld()));
    expect(plan.map((t) => [t.id, t.workshopClosed])).toEqual([
      ["t1", true],
      ["t4", false],
      ["t5", true],
    ]);
  });

  it("the dry run (plan only) writes nothing", async () => {
    const store = oldWorld();
    const before = store.dump();
    planSync(await readState(store));
    expect(store.dump()).toEqual(before);
  });

  it("--apply writes only the flag, and a second run plans nothing", async () => {
    const store = oldWorld();
    await applySync(store, planSync(await readState(store)));
    const after = store.dump();
    expect(toTeam("t1", after["teams/t1"] ?? {}).workshopClosed).toBe(true);
    expect(toTeam("t4", after["teams/t4"] ?? {}).workshopClosed).toBe(false);
    expect(after["teams/t5"]).toEqual({
      workshopId: "w3",
      name: "Owls",
      memberIds: ["u5"],
      dailyReplies: { day: "x", count: 3 },
      workshopClosed: true,
    });
    expect(after["teams/t3"]?.workshopClosed).toBeUndefined();
    expect(after["teams/t6"]?.workshopClosed).toBeUndefined();
    expect(planSync(await readState(store))).toEqual([]);
  });
});
