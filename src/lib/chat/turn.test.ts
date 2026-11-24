import { describe, expect, it } from "vitest";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { ModelError, type ModelProvider } from "@/lib/gemini/types";
import type { ChatStreamEvent } from "@/lib/types";
import { createNdjsonParser } from "./ndjson";
import { startChatTurn, type ChatTurnDeps } from "./turn";

const ref = { uid: "u1", conversationId: "c1" };
const seed = { displayName: "Dana", email: "d@example.com", photoURL: null };
const instantSleep = async () => {};

async function collect(stream: ReadableStream<Uint8Array>): Promise<ChatStreamEvent[]> {
  const parser = createNdjsonParser();
  const decoder = new TextDecoder();
  const out: ChatStreamEvent[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.push(...parser.push(decoder.decode(value, { stream: true })));
  }
  return [...out, ...parser.flush()];
}

const REPLY_CHUNKS = ["שמעתי ", "אתכם. ", "מי המשתמש?"];

/** A scripted model for these tests: yields fixed chunks. */
function replyProvider(chunks: string[] = REPLY_CHUNKS): ModelProvider {
  return {
    name: "test",
    async *stream() {
      for (const chunk of chunks) yield chunk;
    },
  };
}

/** A model that fails before the first token on every call. */
function failingProvider(error: ModelError): ModelProvider {
  return {
    name: "test",
    async *stream() {
      throw error;
    },
  };
}

function setup(provider: ModelProvider = replyProvider()) {
  const store = createMemoryStore();
  let clock = 1000;
  const deps: ChatTurnDeps = {
    store,
    provider,
    systemPrompt: async () => "system",
    now: () => (clock += 10),
    sleep: instantSleep,
  };
  const run = (messageId: string, text: string, signal = new AbortController().signal) =>
    startChatTurn(deps, {
      uid: "u1",
      userSeed: seed,
      body: { conversationId: "c1", messageId, text },
      signal,
    });
  return { store, run };
}

describe("startChatTurn", () => {
  it("streams deltas then done, and persists both messages + stats", async () => {
    const { store, run } = setup();
    const events = await collect(await run("m1", "שלום"));
    const text = events.flatMap((e) => (e.type === "delta" ? [e.text] : [])).join("");
    expect(text).toBe(REPLY_CHUNKS.join(""));
    expect(events.at(-1)).toEqual({
      type: "done",
      messageId: "m1_r",
      xp: 3,
      unlockedBadges: ["first-answer"],
    });
    const docs = store.dump();
    expect(docs[paths.conversation(ref)]).toMatchObject({ title: "שלום", messageCount: 2, xp: 3 });
    expect(docs[paths.message(ref, "m1")]).toMatchObject({ role: "student", text: "שלום" });
    expect(docs[paths.message(ref, "m1_r")]).toMatchObject({
      role: "companion",
      status: "complete",
      text,
    });
  });

  it("replays the saved reply on an idempotent resend without counting again", async () => {
    const { store, run } = setup();
    await collect(await run("m1", "שלום"));
    const events = await collect(await run("m1", "שלום"));
    expect(events).toHaveLength(2);
    expect(events[1]).toMatchObject({ type: "done", unlockedBadges: [] });
    expect(store.dump()[paths.user("u1")]).toMatchObject({ stats: { studentMessages: 1 } });
  });

  it("on a non-transient error: error event, student saved, no companion message", async () => {
    const { store, run } = setup(
      failingProvider(new ModelError("model_unavailable", false, "down")),
    );
    const events = await collect(await run("m1", "hi"));
    expect(events).toEqual([{ type: "error", code: "model_unavailable" }]);
    const docs = store.dump();
    expect(docs[paths.message(ref, "m1")]).toBeDefined();
    expect(docs[paths.message(ref, "m1_r")]).toBeUndefined();
    expect(docs[paths.user("u1")]).toBeUndefined();
  });

  it("a failed, unanswered message does not poison the next turn", async () => {
    let healthy = false;
    const provider: ModelProvider = {
      name: "test",
      stream: (request) =>
        healthy
          ? replyProvider().stream(request)
          : failingProvider(new ModelError("model_unavailable", false, "down")).stream(request),
    };
    const { run } = setup(provider);
    await collect(await run("m1", "hi"));
    healthy = true;
    const events = await collect(await run("m2", "second message"));
    expect(events.at(-1)?.type).toBe("done");
  });

  it("retries transient errors before the first token", async () => {
    let calls = 0;
    const provider: ModelProvider = {
      name: "test",
      async *stream(request) {
        calls++;
        if (calls <= 2) throw new ModelError("rate_limited", true, "429");
        yield* replyProvider().stream(request);
      },
    };
    const { run } = setup(provider);
    const events = await collect(await run("m1", "hi"));
    expect(calls).toBe(3);
    expect(events.at(-1)?.type).toBe("done");
  });

  it("does not retry after the first token (mid-stream failure)", async () => {
    let calls = 0;
    const provider: ModelProvider = {
      name: "test",
      async *stream() {
        calls++;
        yield "partial";
        throw new ModelError("model_unavailable", true, "mid");
      },
    };
    const { store, run } = setup(provider);
    const events = await collect(await run("m1", "hi"));
    expect(calls).toBe(1);
    expect(events).toEqual([
      { type: "delta", text: "partial" },
      { type: "error", code: "model_unavailable" },
    ]);
    expect(store.dump()[paths.message(ref, "m1_r")]).toBeUndefined();
  });

  it("gives up after 3 retries with the mapped code", async () => {
    let calls = 0;
    const provider: ModelProvider = {
      name: "test",
      async *stream() {
        calls++;
        throw new ModelError("rate_limited", true, "429");
      },
    };
    const { run } = setup(provider);
    expect(await collect(await run("m1", "hi"))).toEqual([{ type: "error", code: "rate_limited" }]);
    expect(calls).toBe(4);
  });

  it("on abort saves the partial reply as stopped", async () => {
    const controller = new AbortController();
    const provider: ModelProvider = {
      name: "test",
      async *stream({ signal }) {
        yield "first ";
        controller.abort();
        if (signal.aborted) return;
        yield "never";
      },
    };
    const { store, run } = setup(provider);
    const events = await collect(await run("m1", "hi", controller.signal));
    expect(events).toEqual([{ type: "delta", text: "first " }]);
    expect(store.dump()[paths.message(ref, "m1_r")]).toMatchObject({
      status: "stopped",
      text: "first ",
    });
  });

  it("never leaks raw error messages", async () => {
    const provider: ModelProvider = {
      name: "test",
      async *stream() {
        throw new Error("secret key AIza... leaked");
      },
    };
    const { run } = setup(provider);
    const events = await collect(await run("m1", "hi"));
    expect(JSON.stringify(events)).not.toContain("secret");
    expect(events).toEqual([{ type: "error", code: "unknown" }]);
  });
});
