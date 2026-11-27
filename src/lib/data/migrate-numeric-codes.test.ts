// scripts/migrate-numeric-codes.mjs (v2) against the memory store (it never touches Firebase here).
import { describe, expect, it } from "vitest";
import {
  applyPlan,
  docStoreWriter,
  planMigration,
  readState,
} from "../../../scripts/migrate-numeric-codes.mjs";
import { toTeam } from "./convert-team";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { toRoomList } from "./rooms";

const member = (uid: string, name: string) => ({ uid, name, photoURL: null });

/** An "old" database: letter / 4-digit room codes, teamCodes lookups, one v2 room. */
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
    "teams/t4": { workshopId: "w2", name: "New", passwordSet: true, members: [], createdAt: 30 },
    "roomSecrets/t4": { passwordHash: "scrypt$16384$8$1$c2FsdA==$aGFzaA==", updatedAt: 30 },
    "teamCodes/ABCDE": { teamId: "t1" },
    "teamCodes/XYZ23": { teamId: "t3" },
  });
}

describe("migrate-numeric-codes v2", () => {
  it("plans 6-digit workshop codes and marks every pre-password room not open", async () => {
    const plan = planMigration(await readState(oldWorld()), () => 0);
    expect(plan.workshops).toEqual([
      { id: "w1", name: "Spring", oldCode: "AB3X9K", newCode: "000000" },
    ]);
    type PlannedTeam = { id: string; oldCode: string; hasCodeField: boolean };
    expect(plan.teams.map((t: PlannedTeam) => [t.id, t.oldCode, t.hasCodeField])).toEqual([
      ["t3", "XYZ23", true],
      ["t1", "ABCDE", true],
      ["t2", "0007", true],
    ]);
    expect(plan.deleteTeamCodes.sort()).toEqual(["ABCDE", "XYZ23"]);
  });

  it("the dry-run reads never write", async () => {
    const store = oldWorld();
    const before = store.dump();
    planMigration(await readState(store));
    expect(store.dump()).toEqual(before);
  });

  it("apply: digits, passwordSet:false + previousTeamCode, no teamCode, no teamCodes, summaries", async () => {
    const store = oldWorld();
    const plan = planMigration(await readState(store));
    await applyPlan(docStoreWriter(store), plan, 999);
    const db = store.dump();
    const w1 = db["workshops/w1"];
    expect(w1).toMatchObject({ joinCode: plan.workshops[0].newCode, previousJoinCode: "AB3X9K" });
    expect(String(w1.joinCode)).toMatch(/^\d{6}$/);
    expect(db[paths.joinCode(String(w1.joinCode))]).toEqual({ workshopId: "w1" });
    expect(db["joinCodes/AB3X9K"]).toBeUndefined();
    expect(db["workshops/w2"].joinCode).toBe("000123");

    for (const [id, old] of [
      ["t1", "ABCDE"],
      ["t2", "0007"],
      ["t3", "XYZ23"],
    ]) {
      expect(db[`teams/${id}`]).toMatchObject({ passwordSet: false, previousTeamCode: old });
      expect(Object.keys(db[`teams/${id}`])).not.toContain("teamCode");
      expect(toTeam(id, db[`teams/${id}`]).passwordSet).toBe(false);
    }
    expect(db["teams/t1"]).toMatchObject({ name: "Lions", createdAt: 10 }); // rest kept
    expect(db["teams/t4"]).toEqual({
      workshopId: "w2",
      name: "New",
      passwordSet: true,
      members: [],
      createdAt: 30,
    });
    expect(db["roomSecrets/t4"]).toBeDefined(); // never touched
    expect(Object.keys(db).filter((p) => p.startsWith("teamCodes/"))).toEqual([]);

    expect(toRoomList(db[paths.roomSummary("w1")])).toEqual({
      rooms: [
        { id: "t1", name: "Lions", firstNames: ["Noa", "Omer"], memberCount: 2, open: false },
        { id: "t2", name: "Tigers", firstNames: ["Dana"], memberCount: 1, open: false },
      ],
      updatedAt: 999,
    });
    expect(toRoomList(db[paths.roomSummary("w2")]).rooms.map((r) => [r.id, r.open])).toEqual([
      ["t3", false],
      ["t4", true],
    ]);
    const summaries = JSON.stringify([db[paths.roomSummary("w1")], db[paths.roomSummary("w2")]]);
    expect(summaries).not.toMatch(/0007|ABCDE|XYZ23|scrypt/);
  });

  it("is idempotent: a second run changes no code and no team", async () => {
    const store = oldWorld();
    await applyPlan(docStoreWriter(store), planMigration(await readState(store)), 999);
    const once = store.dump();
    const again = planMigration(await readState(store));
    expect(again.workshops).toEqual([]);
    expect(again.teams).toEqual([]);
    expect(again.deleteTeamCodes).toEqual([]);
    await applyPlan(docStoreWriter(store), again, 999);
    expect(store.dump()).toEqual(once);
  });
});
