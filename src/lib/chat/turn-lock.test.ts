// Phase 3 chat turn: the reply lock (409) and the team's daily limit (429).
import { describe, expect, it } from "vitest";
import { releaseReplyLock } from "@/lib/data/begin-turn";
import { paths } from "@/lib/data/paths";
import type { ModelProvider } from "@/lib/gemini/types";
import { DAILY_REPLY_LIMIT, REPLY_LOCK_TTL_MS } from "@/lib/types";
import { dayKey, isDailyLimitReached, nextDailyReplies } from "./daily-limit";
import { isLockActive, isLockedForOther } from "./reply-lock";
import { collect, deltaText, ref, text } from "./turn-test-utils";
import {
  failingProvider,
  gatedProvider,
  MINUTE,
  NOON,
  replyProvider,
  teamWorld,
} from "./turn-world";

const lockOf = (messageId: string, startedAt: number) => ({
  replyInProgress: { messageId, authorUid: "u1", startedAt },
});

describe("reply lock", () => {
  it("refuses a second message while the companion answers, and leaves no trace of it", async () => {
    const w = teamWorld();
    const gated = gatedProvider();
    const first = await w.send(gated.provider, "m1");
    expect(w.project().replyInProgress).toMatchObject({ messageId: "m1", authorUid: "u1" });

    await expect(w.send(replyProvider(), "m2", { uid: "u2" })).rejects.toMatchObject({
      code: "reply_in_progress",
    });
    expect(w.message("m2")).toBeUndefined();
    expect(w.event("message_sent-m2")).toBeUndefined();

    gated.open();
    expect((await collect(first)).at(-1)?.type).toBe("done");
    expect(w.project().replyInProgress).toBeNull();
    // The lock is free again: the other member can send now.
    expect((await collect(await w.send(replyProvider(), "m2", { uid: "u2" }))).at(-1)?.type).toBe(
      "done",
    );
  });

  it("allows a retry of the SAME message while its own lock is held", async () => {
    const w = teamWorld(
      lockOf("m1", NOON - MINUTE),
      {},
      {
        [paths.message(ref, "m1")]: {
          role: "student",
          text: "ראיינו",
          createdAt: NOON - MINUTE,
          status: "complete",
          authorUid: "u1",
          authorName: "Dana",
        },
      },
    );
    const events = await collect(await w.send(replyProvider("עוד?"), "m1"));
    expect(deltaText(events)).toBe("עוד?");
    expect(w.project().replyInProgress).toBeNull();
    // A resend is not a new message: no second message_sent.
    expect(w.event("message_sent-m1")).toBeUndefined();
  });

  it("ignores a stale lock (older than REPLY_LOCK_TTL_MS)", async () => {
    const w = teamWorld(lockOf("crashed", NOON - REPLY_LOCK_TTL_MS - 1));
    const events = await collect(await w.send(replyProvider(), "m1"));
    expect(events.at(-1)?.type).toBe("done");
    expect(w.project().replyInProgress).toBeNull();
  });

  it("clears the lock after a model failure and after an abort with no text", async () => {
    const failed = teamWorld();
    expect(await collect(await failed.send(failingProvider(), "m1"))).toEqual([
      { type: "error", code: "model_unavailable" },
    ]);
    expect(failed.project().replyInProgress).toBeNull();
    expect(failed.message("m1")).toMatchObject({ role: "student" });

    const aborted = teamWorld();
    const controller = new AbortController();
    const provider: ModelProvider = {
      name: "test",
      async *stream({ signal }) {
        controller.abort();
        if (signal.aborted) return;
        yield text("never");
      },
    };
    expect(
      await collect(await aborted.send(provider, "m1", { signal: controller.signal })),
    ).toEqual([]);
    expect(aborted.project().replyInProgress).toBeNull();
    expect(aborted.message("m1_r")).toBeUndefined();
  });

  it("only the owner clears the lock", async () => {
    const w = teamWorld(lockOf("m2", NOON));
    expect(await releaseReplyLock(w.store, ref, "m1")).toBe(false);
    expect(w.project().replyInProgress?.messageId).toBe("m2");
    expect(await releaseReplyLock(w.store, ref, "m2")).toBe(true);
    expect(w.project().replyInProgress).toBeNull();
  });

  it("pure helpers", () => {
    const lock = { messageId: "m1", authorUid: "u1", startedAt: 0 };
    expect(isLockActive(null, 0)).toBe(false);
    expect(isLockActive(lock, REPLY_LOCK_TTL_MS - 1)).toBe(true);
    expect(isLockActive(lock, REPLY_LOCK_TTL_MS)).toBe(false);
    expect(isLockedForOther(lock, "m1", 1)).toBe(false);
    expect(isLockedForOther(lock, "m2", 1)).toBe(true);
  });
});

describe("daily limit", () => {
  const today = dayKey(NOON);

  it("uses the Asia/Jerusalem calendar day", () => {
    expect(today).toBe("2026-11-25");
    // 23:30 UTC on the 25th is already the 26th in Jerusalem (UTC+2).
    expect(dayKey(Date.UTC(2026, 10, 25, 23, 30))).toBe("2026-11-26");
    expect(nextDailyReplies({ day: "2026-11-24", count: 50 }, NOON)).toEqual({
      day: today,
      count: 1,
    });
    expect(isDailyLimitReached({ day: "2026-11-24", count: 99 }, NOON)).toBe(false);
  });

  it("the 50th reply is allowed, the 51st is refused without saving the message", async () => {
    const w = teamWorld({}, { dailyReplies: { day: today, count: DAILY_REPLY_LIMIT - 1 } });
    expect((await collect(await w.send(replyProvider(), "m50"))).at(-1)?.type).toBe("done");
    expect(w.team().dailyReplies).toEqual({ day: today, count: DAILY_REPLY_LIMIT });

    await expect(w.send(replyProvider(), "m51", { uid: "u2" })).rejects.toMatchObject({
      code: "daily_limit",
    });
    expect(w.message("m51")).toBeUndefined();
    expect(w.project().replyInProgress).toBeNull();

    // A resend of an answered message replays it: allowed and not counted, even at the limit.
    const replay = await collect(await w.send(replyProvider("other"), "m50"));
    expect(deltaText(replay)).toBe("מה עוד שמעתם?");
    expect(w.team().dailyReplies.count).toBe(DAILY_REPLY_LIMIT);

    // A new day resets the count.
    w.advance(24 * 60 * MINUTE);
    expect((await collect(await w.send(replyProvider(), "m51", { uid: "u2" }))).at(-1)?.type).toBe(
      "done",
    );
    expect(w.team().dailyReplies).toEqual({ day: "2026-11-26", count: 1 });
  });

  it("counts only complete replies, once per student message", async () => {
    const w = teamWorld();
    await collect(await w.send(failingProvider(), "m1"));
    expect(w.team().dailyReplies.count).toBe(0);
    await collect(await w.send(replyProvider(), "m1"));
    await collect(await w.send(replyProvider(), "m1"));
    expect(w.team().dailyReplies).toEqual({ day: today, count: 1 });
  });
});
