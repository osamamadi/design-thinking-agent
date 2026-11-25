// Gemini quota / rate limit during a chat turn: distinct code, the student message stays saved,
// the reply lock is released, nothing is counted, and a retry of the same message works.
// Mocked providers only (no real Gemini call).
import { ApiError } from "@google/genai";
import { describe, expect, it } from "vitest";
import { he } from "@/i18n/he";
import { toModelError } from "@/lib/gemini/errors";
import type { ModelProvider } from "@/lib/gemini/types";
import { ChatSession, type ChatTransport } from "./session";
import { collect } from "./turn-test-utils";
import { replyProvider, teamWorld } from "./turn-world";

/** Fails like the real provider does (SDK error mapped by toModelError), `failures` times. */
function quotaProvider(failures: number, message = "RESOURCE_EXHAUSTED") {
  let calls = 0;
  const provider: ModelProvider = {
    name: "test",
    async *stream(request) {
      calls++;
      if (calls <= failures) throw toModelError(new ApiError({ message, status: 429 }));
      yield* replyProvider().stream(request);
    },
  };
  return { provider, calls: () => calls };
}

describe("chat turn on a Gemini quota error", () => {
  it("answers rate_limited, keeps the student message, releases the lock, counts nothing", async () => {
    const w = teamWorld();
    const quota = quotaProvider(Infinity);
    const events = await collect(await w.send(quota.provider, "m1"));

    expect(events).toEqual([{ type: "error", code: "rate_limited" }]);
    expect(quota.calls()).toBe(2); // one retry at most
    expect(w.message("m1")).toMatchObject({ role: "student", authorUid: "u1" });
    expect(w.message("m1_r")).toBeUndefined();
    expect(w.project().replyInProgress).toBeNull();
    expect(w.team().dailyReplies.count).toBe(0);

    // The composer is free for the team: another member can send right away.
    const other = await collect(await w.send(replyProvider(), "m2", { uid: "u2" }));
    expect(other.at(-1)?.type).toBe("done");
  });

  it("does not wait for a long suggested delay (no retry)", async () => {
    const w = teamWorld();
    const quota = quotaProvider(
      Infinity,
      '{"error":{"code":429,"details":[{"retryDelay":"40s"}]}}',
    );
    expect(await collect(await w.send(quota.provider, "m1"))).toEqual([
      { type: "error", code: "rate_limited" },
    ]);
    expect(quota.calls()).toBe(1);
  });

  it("a retry of the same message (same id) gets the reply later", async () => {
    const w = teamWorld();
    await collect(await w.send(quotaProvider(Infinity).provider, "m1"));
    const events = await collect(await w.send(replyProvider(), "m1"));
    expect(events.at(-1)?.type).toBe("done");
    expect(w.message("m1_r")).toMatchObject({ role: "companion", status: "complete" });
    expect(w.team().dailyReplies.count).toBe(1);
  });

  it("one quota blip is retried once and then answered", async () => {
    const w = teamWorld();
    const quota = quotaProvider(1);
    expect((await collect(await w.send(quota.provider, "m1"))).at(-1)?.type).toBe("done");
    expect(quota.calls()).toBe(2);
  });
});

describe("client: the busy message", () => {
  const streamOf =
    (line: string): ChatTransport =>
    async () =>
      new Response(`${line}\n`, { status: 200 });

  it("maps the stream error to rate_limited and keeps the message for retry", async () => {
    const session = new ChatSession("p1");
    await session.send("hello", streamOf('{"type":"error","code":"rate_limited"}'));
    expect(session.getState().error).toBe("rate_limited");
    expect(session.getState().failed).toMatchObject({ text: "hello" });
    expect(session.getState().isStreaming).toBe(false);
  });

  it("has its own Hebrew text, distinct from the daily limit and the generic error", () => {
    expect(he.errors.rate_limited).toContain("עסוק");
    expect(he.errors.rate_limited).not.toBe(he.errors.daily_limit);
    expect(he.errors.rate_limited).not.toBe(he.errors.unknown);
    expect(he.errors.unknown).toContain("משהו השתבש");
  });

  it("a generic stream error still maps to unknown", async () => {
    const session = new ChatSession("p1");
    await session.send("hello", streamOf('{"type":"error","code":"unknown"}'));
    expect(session.getState().error).toBe("unknown");
  });
});
