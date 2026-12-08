// Admin read cost (docs/must-list-contract.md A4): documents read per poll, counted with a wrapper
// around the memory store the way Firestore bills them (a get = 1, a query = the documents it
// returns, at least 1). The workshop poll must not grow with the number of messages; the team
// view's later polls read only what is new.
import { describe, expect, it } from "vitest";
import { beginTurn } from "@/lib/data/begin-turn";
import type { MemoryStore } from "@/lib/data/memory-store";
import type { DocStore } from "@/lib/data/store";
import type { Team } from "@/lib/types";
import { parseSince } from "./access";
import { mergeTeamDetail, newestTime } from "./client";
import { createWorld, projectPath, type World } from "./test-world";
import { buildTeamDetail, buildWorkshopDetail, SINCE_OVERLAP_MS } from "./views";

/** The store, with a counter of billed document reads. */
function counting(store: MemoryStore): { store: DocStore; reads: () => number; reset: () => void } {
  let reads = 0;
  const wrapped: DocStore = {
    ...store,
    async get(path) {
      reads++;
      return store.get(path);
    },
    async list(collection, options) {
      const rows = await store.list(collection, options);
      reads += Math.max(1, rows.length);
      return rows;
    },
    transaction: (fn) => store.transaction(fn),
  };
  return { store: wrapped, reads: () => reads, reset: () => (reads = 0) };
}

const TEAMS = 8;
const PER_TEAM = 100; // 50 student messages + 50 replies

/** 8 teams of 100 messages. `fields`: the project carries the counts a chat turn keeps. */
async function bigClass(fields: boolean): Promise<{ w: World; teams: Team[] }> {
  const w = await createWorld();
  const teams: Team[] = [];
  for (let t = 0; t < TEAMS; t++) {
    await w.addStudent(`u${t}`, `Student ${t}`, t);
    const team = await w.team(`Team ${t}`, `u${t}`, 100 + t);
    let last = 0;
    for (let m = 0; m < PER_TEAM / 2; m++) {
      last = 1_000 + t * 1_000_000 + m * 10_000; // one message every 10 s
      await w.say(team, `t${t}m${m}`, `u${t}`, "שלום", last, "תשובה");
    }
    if (fields) {
      // What beginTurn (student count, memberActivity) and completeTurn (messageCount, updatedAt) keep.
      await w.store.set(
        projectPath(team),
        {
          studentMessageCount: PER_TEAM / 2,
          messageCount: PER_TEAM,
          updatedAt: last + 1,
          memberActivity: { [`u${t}`]: last },
        },
        { merge: true },
      );
    }
    teams.push(team);
  }
  return { w, teams };
}

describe("workshop poll read cost", () => {
  it("reads 1 + teams x 2 documents, whatever the number of messages (8 teams x 100)", async () => {
    const before = await bigClass(false);
    const legacy = counting(before.w.store);
    const old = await buildWorkshopDetail(legacy.store, before.w.workshop.id);

    const after = await bigClass(true);
    const cheap = counting(after.w.store);
    const now = await buildWorkshopDetail(cheap.store, after.w.workshop.id);

    // Before: workshop + 8 teams + per team (project + 100 messages) = 817.
    expect(legacy.reads()).toBe(1 + TEAMS + TEAMS * (1 + PER_TEAM));
    // After: workshop + 8 teams + 8 projects = 17.
    expect(cheap.reads()).toBe(1 + TEAMS * 2);
    // Same numbers for the admin.
    expect(now?.teams.map((r) => [r.name, r.messageCount, r.lastActivityAt])).toEqual(
      old?.teams.map((r) => [r.name, r.messageCount, r.lastActivityAt]),
    );
    expect(now?.teams[0]?.messageCount).toBe(PER_TEAM);
  });

  it("does not grow with more messages", async () => {
    const { w, teams } = await bigClass(true);
    const c = counting(w.store);
    await buildWorkshopDetail(c.store, w.workshop.id);
    const first = c.reads();
    for (let m = 0; m < 50; m++) await w.say(teams[0] as Team, `extra${m}`, "u0", "x", 9_000_000 + m);
    c.reset();
    await buildWorkshopDetail(c.store, w.workshop.id);
    expect(c.reads()).toBe(first);
  });

  it("counts a student message while its reply is in flight, through a real chat turn", async () => {
    const w = await createWorld();
    await w.addStudent("u1", "Dana", 1);
    const team = await w.team("Lions", "u1", 100);
    await w.say(team, "old1", "u1", "before the count existed", 500, "reply");
    const turn = (messageId: string, now: number) =>
      beginTurn(w.store, {
        ref: { projectId: team.projectId },
        uid: "u1",
        authorName: "Dana",
        messageId,
        text: "שלום",
        pasted: false,
        pastedLength: 0,
        now,
      });
    // The first turn after the change counts the old student messages once (old1 + m1 = 2).
    expect((await turn("m1", 1_000)).kind).toBe("start");
    expect(w.store.dump()[projectPath(team)]?.studentMessageCount).toBe(2);
    const row = (await buildWorkshopDetail(w.store, w.workshop.id))?.teams[0];
    // old1, its reply and m1 (no reply yet). messageCount on the project is 0 here: w.say does not
    // finish a turn, so the reply of old1 is not in it; the fallback is not used either.
    expect(row?.messageCount).toBe(2);
    expect(row?.lastActivityAt).toBe(1_000);
    // A resend of the same id is not counted twice.
    await w.store.set(projectPath(team), { replyInProgress: null }, { merge: true });
    expect((await turn("m1", 1_100)).kind).toBe("start");
    expect(w.store.dump()[projectPath(team)]?.studentMessageCount).toBe(2);
  });

  it("old projects without the count fall back to reading their messages", async () => {
    const w = await createWorld();
    await w.addStudent("u1", "Dana", 1);
    const team = await w.team("Lions", "u1", 100);
    await w.say(team, "m1", "u1", "hi", 1_000, "hello");
    await w.say(team, "m2", "u1", "unanswered", 2_000);
    const row = (await buildWorkshopDetail(w.store, w.workshop.id))?.teams[0];
    expect(row).toMatchObject({ messageCount: 3, lastActivityAt: 2_000 });
  });
});

describe("team view incremental poll", () => {
  it("a later poll reads only the newer messages and events, and the merge equals a full read", async () => {
    const { w, teams } = await bigClass(true);
    const team = teams[0] as Team;
    const c = counting(w.store);

    const first = await buildTeamDetail(c.store, team.id);
    // team + project + 100 messages + events (none: 1 read) + brief (missing: 1 read).
    expect(c.reads()).toBe(1 + 1 + PER_TEAM + 1 + 1);
    if (!first) throw new Error("no detail");

    // Nothing new; long after the overlap.
    const since = newestTime(first);
    c.reset();
    const quiet = await buildTeamDetail(c.store, team.id, since + SINCE_OVERLAP_MS + 1);
    expect(c.reads()).toBe(5);
    expect(quiet?.messages).toEqual([]);

    // New messages arrive, one of them saved slightly out of order (older createdAt).
    await w.say(team, "late", "u0", "late", since - 5_000, "late reply");
    await w.say(team, "new", "u0", "new", since + 50_000);
    await w.event(team, "e-new", { type: "message_sent", at: since + 50_000, authorUid: "u0", data: {} });
    c.reset();
    const next = await buildTeamDetail(c.store, team.id, since);
    if (!next) throw new Error("no detail");
    // Only the overlap window and the new ones: far below a full read.
    expect(c.reads()).toBeLessThan(40);
    expect(next.messages.map((m) => m.id)).toContain("late");
    expect(next.project.messageCount).toBe(PER_TEAM); // fields not updated by w.say: the client recounts

    const merged = mergeTeamDetail(first, next);
    const full = await buildTeamDetail(w.store, team.id);
    expect(merged.messages).toEqual(full?.messages);
    expect(merged.events).toEqual(full?.events);
    expect(merged.project.messageCount).toBe(full?.messages.length);
    // Merging the same answer twice changes nothing (ties and overlaps are de-duplicated by id).
    expect(mergeTeamDetail(merged, next)).toEqual(merged);
  });

  it("parses since strictly", () => {
    expect(parseSince(null)).toBeUndefined();
    expect(parseSince("0")).toBe(0);
    expect(parseSince("1765000000000")).toBe(1_765_000_000_000);
    for (const bad of ["", "-1", "1.5", "abc", "1e9", "9".repeat(16)]) {
      expect(parseSince(bad)).toBe("invalid");
    }
  });
});
