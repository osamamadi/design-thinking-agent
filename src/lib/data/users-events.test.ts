import { describe, expect, it } from "vitest";
import { createEventRepository, eventIds, writeEvent } from "./events";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { createUserRepository, newUserDoc } from "./users";

const ref = { projectId: "p1" };
const seed = { displayName: "Dana", email: "d@example.com", photoURL: null };

describe("user repository", () => {
  it("newUserDoc keeps exactly the keys the client create rule allows", () => {
    expect(Object.keys(newUserDoc(seed, 1)).sort()).toEqual(
      [
        "badges",
        "createdAt",
        "displayName",
        "email",
        "onboardingCompleted",
        "photoURL",
        "stats",
      ].sort(),
    );
  });

  it("creates with a role once, then sets consent and the active workshop", async () => {
    const store = createMemoryStore();
    const users = createUserRepository(store);
    expect(await users.createWithRole("u1", seed, "admin", 5)).toBe(true);
    expect(await users.createWithRole("u1", seed, "student", 6)).toBe(false);
    await users.setConsent("u1", true, 10);
    await users.setConsent("u1", false, 20); // can be changed any time
    await users.setActiveWorkshop("u1", { id: "w1", name: "Spring" });
    expect(await users.get("u1")).toMatchObject({
      displayName: "Dana",
      createdAt: 5,
      role: "admin",
      researchConsent: { agreed: false, at: 20 },
      activeWorkshop: { id: "w1", name: "Spring" },
    });
    await users.setRole("u1", "student");
    expect((await users.get("u1"))?.role).toBe("student");
    // A stale stored "staff" (role removed on 2026-11-25) reads as a student.
    await store.set(paths.user("u1"), { role: "staff" }, { merge: true });
    expect((await users.get("u1"))?.role).toBe("student");
    expect(await users.get("nobody")).toBeNull();
  });
});

describe("events", () => {
  it("deterministic ids never duplicate an event; listing is oldest first", async () => {
    const store = createMemoryStore();
    const event = (at: number) => ({
      type: "message_sent" as const,
      at,
      authorUid: "u1",
      data: { stage: "empathy", length: 5, pasted: true, pastedLength: 5 },
    });
    await store.transaction(async (tx) => {
      writeEvent(tx, ref, eventIds.messageSent("m2"), event(30));
      writeEvent(tx, ref, eventIds.messageSent("m1"), event(10));
    });
    await store.transaction(async (tx) => {
      writeEvent(tx, ref, eventIds.messageSent("m1"), event(10)); // a retried write
      writeEvent(tx, ref, eventIds.auto(), {
        type: "stage_transition",
        at: 20,
        authorUid: null,
        data: { from: "empathy", to: "define", initiatedBy: "agent", messagesInStage: 8 },
      });
    });
    const events = await createEventRepository(store).list(ref);
    expect(events.map((e) => [e.type, e.at])).toEqual([
      ["message_sent", 10],
      ["stage_transition", 20],
      ["message_sent", 30],
    ]);
    expect(events[0]).toMatchObject({ id: "message_sent-m1", authorUid: "u1" });
    expect(store.dump()[paths.event(ref, "message_sent-m1")]).toEqual(eventDocShape(10));
  });

  it("uses the contract's id formats", () => {
    expect(eventIds.sessionStart("m1")).toBe("session_start-m1");
    expect(eventIds.shortcutRequest("m1")).toBe("shortcut_request-m1");
    expect(eventIds.transitionSuggested("m1_r")).toBe("transition_suggested-m1_r");
    expect(eventIds.artifactSaved("m1_r")).toBe("artifact_saved-m1_r");
    expect(eventIds.auto()).not.toBe(eventIds.auto());
  });
});

function eventDocShape(at: number) {
  return {
    type: "message_sent",
    at,
    authorUid: "u1",
    data: { stage: "empathy", length: 5, pasted: true, pastedLength: 5 },
  };
}

describe("memory store queries", () => {
  it("filters with == and array-contains, orderBy optional, also inside transactions", async () => {
    const store = createMemoryStore({
      "teams/a": { workshopId: "w1", memberIds: ["u1", "u2"], createdAt: 3 },
      "teams/b": { workshopId: "w2", memberIds: ["u2"], createdAt: 1 },
      "teams/c": { workshopId: "w1", memberIds: ["u3"], createdAt: 2 },
      "teams/a/sub/x": { workshopId: "w1" },
    });
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort();
    expect(
      ids(await store.list("teams", { where: [{ field: "workshopId", op: "==", value: "w1" }] })),
    ).toEqual(["a", "c"]);
    expect(
      ids(
        await store.list("teams", {
          where: [{ field: "memberIds", op: "array-contains", value: "u2" }],
        }),
      ),
    ).toEqual(["a", "b"]);
    const both = await store.list("teams", {
      where: [
        { field: "workshopId", op: "==", value: "w1" },
        { field: "memberIds", op: "array-contains", value: "u2" },
      ],
    });
    expect(ids(both)).toEqual(["a"]);
    expect((await store.list("teams", { orderBy: "createdAt" })).map((r) => r.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
    const inTx = await store.transaction((tx) =>
      tx.list("teams", { where: [{ field: "memberIds", op: "array-contains", value: "u3" }] }),
    );
    expect(ids(inTx)).toEqual(["c"]);
  });
});
