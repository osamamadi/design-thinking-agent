// scripts/migrate-numeric-codes.mjs against the memory store (it never touches Firebase here).
import { describe, expect, it } from "vitest";
import { applyPlan, planMigration, readState } from "../../../scripts/migrate-numeric-codes.mjs";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { toRoomList } from "./rooms";

const member = (uid: string, name: string) => ({ uid, name, photoURL: null });

/** An "old" database: letter codes, teamCodes lookups, one workshop already migrated. */
function oldWorld() {
  return createMemoryStore({
    "workshops/w1": { name: "Spring", joinCode: "AB3X9K", status: "open", createdAt: 1 },
    "workshops/w2": { name: "Done", joinCode: "000123", status: "open", createdAt: 2 },
    "joinCodes/AB3X9K": { workshopId: "w1" },
    "joinCodes/000123": { workshopId: "w2" },
    "teams/t1": {
      workshopId: "w1",
      name: "Lions",
      teamCode: "ABCDE",
      members: [member("u1", "Noa Levi"), member("u2", "Omer")],
      createdAt: 10,
    },
    "teams/t2": {
      workshopId: "w1",
      name: "Tigers",
      teamCode: "0007",
      members: [member("u3", "Dana")],
      createdAt: 20,
    },
    "teams/t3": { workshopId: "w2", name: "Bears", teamCode: "XYZ23", members: [], createdAt: 5 },
    "teamCodes/ABCDE": { teamId: "t1" },
    "teamCodes/XYZ23": { teamId: "t3" },
  });
}

/** A scripted random source: always 0 first (a collision), then 7s. */
const scripted = () => {
  let n = 0;
  return () => (n++ < 4 ? 0 : 7);
};

describe("migrate-numeric-codes", () => {
  it("plans new codes only where needed, unique within the workshop", async () => {
    const store = oldWorld();
    const plan = planMigration(await readState(store), scripted());
    expect(plan.workshops).toEqual([
      { id: "w1", name: "Spring", oldCode: "AB3X9K", newCode: expect.stringMatching(/^\d{6}$/) },
    ]);
    expect(plan.workshops[0].newCode).not.toBe("000123");
    expect(plan.teams.map((t) => [t.id, t.oldCode])).toEqual([
      ["t3", "XYZ23"],
      ["t1", "ABCDE"],
    ]);
    for (const t of plan.teams) expect(t.newCode).toMatch(/^\d{4}$/);
    const t1 = plan.teams.find((t) => t.id === "t1");
    expect(t1?.newCode).not.toBe("0007"); // t2 already holds it in w1
    expect(plan.deleteTeamCodes.sort()).toEqual(["ABCDE", "XYZ23"]);
  });

  it("the dry-run reads never write", async () => {
    const store = oldWorld();
    const before = store.dump();
    planMigration(await readState(store));
    expect(store.dump()).toEqual(before);
  });

  it("apply rewrites codes, lookups and summaries; a second run changes no code", async () => {
    const store = oldWorld();
    const plan = planMigration(await readState(store));
    await applyPlan(store, plan, 999);
    const db = store.dump();
    const w1 = db["workshops/w1"];
    expect(w1).toMatchObject({ joinCode: plan.workshops[0].newCode, previousJoinCode: "AB3X9K" });
    expect(db[paths.joinCode(String(w1.joinCode))]).toEqual({ workshopId: "w1" });
    expect(db["joinCodes/AB3X9K"]).toBeUndefined();
    expect(db["workshops/w2"].joinCode).toBe("000123");
    expect(db["teams/t1"]).toMatchObject({ previousTeamCode: "ABCDE" });
    expect(String(db["teams/t1"].teamCode)).toMatch(/^\d{4}$/);
    expect(db["teams/t2"]).toMatchObject({ teamCode: "0007" });
    expect(db["teams/t2"].previousTeamCode).toBeUndefined();
    expect(Object.keys(db).filter((p) => p.startsWith("teamCodes/"))).toEqual([]);
    expect(toRoomList(db[paths.roomSummary("w1")])).toEqual({
      rooms: [
        { id: "t1", name: "Lions", firstNames: ["Noa", "Omer"], memberCount: 2 },
        { id: "t2", name: "Tigers", firstNames: ["Dana"], memberCount: 1 },
      ],
      updatedAt: 999,
    });
    expect(JSON.stringify(db[paths.roomSummary("w1")])).not.toContain("0007");

    const again = planMigration(await readState(store));
    expect(again.workshops).toEqual([]);
    expect(again.teams).toEqual([]);
    expect(again.deleteTeamCodes).toEqual([]);
    expect(again.summaries.map((s: { workshopId: string }) => s.workshopId).sort()).toEqual([
      "w1",
      "w2",
    ]);
  });
});
