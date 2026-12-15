import { describe, expect, it } from "vitest";
import { createMemoryStore } from "./memory-store";
import { createMessageRepository, type StudentMessageInput } from "./messages";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import { completeTurn } from "./turns";

const ref = { projectId: "p1" };
const seed = { displayName: "Dana", email: "dana@example.com", photoURL: null };
const author = { authorUid: "u1", authorName: "Dana" };
const student = (id: string, text: string, now: number): StudentMessageInput => ({
  id,
  text,
  now,
  ...author,
});
const projectStore = () =>
  createMemoryStore({
    [paths.project(ref)]: newProjectDoc({
      teamId: "t1",
      workshopId: "w1",
      memberIds: ["u1"],
      title: "Team",
      now: 10,
    }),
  });

describe("message repository (in-memory store)", () => {
  it("upserts the student message once per id (idempotent resend)", async () => {
    const store = createMemoryStore();
    const repo = createMessageRepository(store);
    const first = await repo.upsertStudent(ref, student("m1", "שלום", 1000));
    const again = await repo.upsertStudent(ref, {
      ...student("m1", "changed", 5000),
      authorUid: "x",
    });
    expect(first.created).toBe(true);
    expect(again.created).toBe(false);
    expect(again.message).toEqual({
      id: "m1",
      role: "student",
      text: "שלום",
      createdAt: 1000,
      status: "complete",
      briefVersionId: null,
      authorUid: "u1",
      authorName: "Dana",
    });
    expect(Object.keys(store.dump())).toEqual([paths.message(ref, "m1")]);
  });

  it("lists the newest N messages oldest-first", async () => {
    const store = createMemoryStore();
    const repo = createMessageRepository(store);
    for (let i = 0; i < 25; i++) {
      await repo.upsertStudent(ref, student(`m${i}`, `t${i}`, 1000 + i));
    }
    const recent = await repo.listRecent(ref, 20);
    expect(recent).toHaveLength(20);
    expect(recent[0].id).toBe("m5");
    expect(recent.at(-1)?.id).toBe("m24");
  });

  it("only lists direct children of the project", async () => {
    const store = createMemoryStore();
    const repo = createMessageRepository(store);
    await repo.upsertStudent(ref, student("a", "a", 1));
    await repo.upsertStudent({ projectId: "p2" }, student("b", "b", 2));
    expect((await repo.listRecent(ref)).map((m) => m.id)).toEqual(["a"]);
  });

  it("saves a stopped companion message and reads it back", async () => {
    const repo = createMessageRepository(createMemoryStore());
    await repo.saveCompanion(ref, { id: "m1_r", text: "חלקי", status: "stopped", now: 2 });
    expect(await repo.get(ref, "m1_r")).toMatchObject({ role: "companion", status: "stopped" });
    expect(await repo.get(ref, "missing")).toBeNull();
  });
});

describe("completeTurn", () => {
  it("saves the reply and updates stats, badges, xp, messageCount, updatedAt", async () => {
    const store = projectStore();
    await createMessageRepository(store).upsertStudent(ref, student("m1", "hi", 10));
    const result = await completeTurn(store, {
      ref,
      uid: "u1",
      studentMessageId: "m1",
      studentText: "hi",
      companionText: "reply",
      status: "complete",
      userSeed: seed,
      now: 20,
    });
    expect(result).toEqual({
      companionMessageId: "m1_r",
      companionText: "reply",
      xp: 3,
      unlockedBadges: ["first-answer"],
      counted: true,
    });
    const docs = store.dump();
    expect(docs[paths.user("u1")]).toMatchObject({
      displayName: "Dana",
      onboardingCompleted: false,
      stats: { studentMessages: 1 },
      badges: { "first-answer": { unlockedAt: 20 } },
    });
    expect(docs[paths.project(ref)]).toMatchObject({
      xp: 3,
      messageCount: 2,
      updatedAt: 20,
      title: "Team",
    });
    expect(docs[paths.message(ref, "m1_r")]).toMatchObject({ role: "companion", text: "reply" });
  });

  it("does not double-count the same student message", async () => {
    const store = projectStore();
    const input = {
      ref,
      uid: "u1",
      studentMessageId: "m1",
      studentText: "hi",
      companionText: "reply",
      status: "complete" as const,
      userSeed: seed,
      now: 20,
    };
    await createMessageRepository(store).upsertStudent(ref, student("m1", "hi", 10));
    await completeTurn(store, input);
    const second = await completeTurn(store, input);
    expect(second).toMatchObject({ counted: false, unlockedBadges: [], xp: 3 });
    expect(store.dump()[paths.user("u1")]).toMatchObject({ stats: { studentMessages: 1 } });
  });

  it("keeps saved badges when a later message unlocks nothing new", async () => {
    const store = projectStore();
    const turn = (id: string, now: number) =>
      completeTurn(store, {
        ref,
        uid: "u1",
        studentMessageId: id,
        studentText: "hi",
        companionText: "reply",
        status: "complete",
        userSeed: seed,
        now,
      });
    await createMessageRepository(store).upsertStudent(ref, student("m1", "hi", 10));
    await createMessageRepository(store).upsertStudent(ref, student("m2", "hi", 11));
    await createMessageRepository(store).upsertStudent(ref, student("m3", "hi", 12));

    expect((await turn("m1", 20)).unlockedBadges).toEqual(["first-answer"]);
    expect((await turn("m2", 30)).unlockedBadges).toEqual([]);
    expect(store.dump()[paths.user("u1")]).toMatchObject({
      badges: { "first-answer": { unlockedAt: 20 } },
    });
    expect((await turn("m3", 40)).unlockedBadges).toEqual([]);
    expect(store.dump()[paths.user("u1")]).toMatchObject({
      badges: { "first-answer": { unlockedAt: 20 } },
    });
  });

  it("does not overwrite fields the client owns (onboardingCompleted)", async () => {
    const store = createMemoryStore({
      ...projectStore().dump(),
      [paths.user("u1")]: {
        displayName: "Dana",
        onboardingCompleted: true,
        stats: { studentMessages: 9 },
        badges: { "first-answer": { unlockedAt: 1 } },
      },
    });
    const result = await completeTurn(store, {
      ref,
      uid: "u1",
      studentMessageId: "m10",
      studentText: "hi",
      companionText: "r",
      status: "stopped",
      userSeed: { displayName: "Other", email: null, photoURL: null },
      now: 30,
    });
    expect(result.unlockedBadges).toEqual(["ten-messages"]);
    expect(store.dump()[paths.user("u1")]).toMatchObject({
      displayName: "Dana",
      onboardingCompleted: true,
      stats: { studentMessages: 10 },
      badges: { "first-answer": { unlockedAt: 1 }, "ten-messages": { unlockedAt: 30 } },
    });
  });
});
