// Circuit breaker: mocked providers only, no network, no Gemini key.
import { describe, expect, it } from "vitest";
import { streamModelReply } from "@/lib/agent/reply";
import { BREAKER_OPEN_MS, withCircuitBreaker } from "./breaker";
import { ModelError, type ModelChunk, type ModelProvider, type StreamRequest } from "./types";

const request = (): StreamRequest => ({
  systemPrompt: "s",
  history: [{ role: "user", content: "hi" }] as never,
  currentText: "hi",
  signal: new AbortController().signal,
});

/** A provider that counts calls and fails with the given error (or yields text). */
function scripted(plan: (call: number) => Error | string) {
  const state = { calls: 0 };
  const provider: ModelProvider = {
    name: "scripted",
    async *stream(): AsyncGenerator<ModelChunk> {
      const outcome = plan(++state.calls);
      if (outcome instanceof Error) throw outcome;
      yield { type: "text", text: outcome };
    },
  };
  return { provider, state };
}

const quota = () => Object.assign(new Error("RESOURCE_EXHAUSTED"), { status: 429 });
const drain = async (p: ModelProvider) => {
  let text = "";
  for await (const chunk of p.stream(request())) if (chunk.type === "text") text += chunk.text;
  return text;
};

describe("circuit breaker", () => {
  it("passes normal calls through and counts them", async () => {
    const { provider, state } = scripted(() => "שלום");
    const guarded = withCircuitBreaker(provider);
    expect(await drain(guarded)).toBe("שלום");
    expect(state.calls).toBe(1);
    expect(guarded.stats()).toMatchObject({ trips: 0, blocked: 0, passed: 1, openUntil: 0 });
  });

  it("the first 429 opens it and is not retryable; the next 60 s send nothing to Gemini", async () => {
    let t = 1_000_000;
    const logs: string[] = [];
    const { provider, state } = scripted((n) => (n === 1 ? quota() : "ok"));
    const guarded = withCircuitBreaker(provider, { now: () => t, log: (m) => logs.push(m) });

    const first = await drain(guarded).catch((e: unknown) => e);
    expect(first).toBeInstanceOf(ModelError);
    expect(first).toMatchObject({ code: "rate_limited", transient: false });

    // Ten more attempts inside the window: all refused locally, the provider is never called.
    for (let i = 0; i < 10; i++) {
      t += 1_000;
      const refused = await drain(guarded).catch((e: unknown) => e);
      expect(refused).toMatchObject({ code: "rate_limited", transient: false });
    }
    expect(state.calls).toBe(1);
    expect(guarded.stats()).toMatchObject({ trips: 1, blocked: 10, passed: 1 });
    expect(logs[0]).toMatch(/429 received/);
    expect(logs).toHaveLength(11);
  });

  it("closes after 60 s and lets the next call through", async () => {
    let t = 5_000;
    const { provider, state } = scripted((n) => (n === 1 ? quota() : "back"));
    const guarded = withCircuitBreaker(provider, { now: () => t });
    await drain(guarded).catch(() => undefined);
    t += BREAKER_OPEN_MS - 1;
    await expect(drain(guarded)).rejects.toMatchObject({ code: "rate_limited" });
    expect(state.calls).toBe(1);
    t += 2;
    expect(await drain(guarded)).toBe("back");
    expect(state.calls).toBe(2);
  });

  it("a 429 in the middle of a stream also opens it", async () => {
    const state = { calls: 0 };
    const provider: ModelProvider = {
      name: "midstream",
      async *stream() {
        state.calls++;
        yield { type: "text", text: "half" } as ModelChunk;
        throw quota();
      },
    };
    const guarded = withCircuitBreaker(provider);
    await expect(drain(guarded)).rejects.toMatchObject({ code: "rate_limited" });
    await expect(drain(guarded)).rejects.toMatchObject({ code: "rate_limited" });
    expect(state.calls).toBe(1);
  });

  it("other errors and aborts do not open it", async () => {
    const abort = Object.assign(new Error("aborted"), { name: "AbortError" });
    const outcomes: (Error | string)[] = [
      Object.assign(new Error("boom"), { status: 503 }),
      abort,
      "fine",
    ];
    const { provider, state } = scripted((n) => outcomes[n - 1]);
    const guarded = withCircuitBreaker(provider);
    await expect(drain(guarded)).rejects.toThrow("boom");
    await expect(drain(guarded)).rejects.toThrow("aborted");
    expect(await drain(guarded)).toBe("fine");
    expect(state.calls).toBe(3);
    expect(guarded.stats().trips).toBe(0);
  });

  it("a whole chat reply after a 429 costs exactly ONE Gemini call (no retry, no follow-up)", async () => {
    const { provider, state } = scripted(() => quota());
    const guarded = withCircuitBreaker(provider);
    const options = {
      provider: guarded,
      request: request(),
      followUp: true,
      onText: () => {},
      sleep: async () => {},
      log: () => {},
      describe: () => ({}),
    };
    await expect(streamModelReply(options)).rejects.toMatchObject({ code: "rate_limited" });
    expect(state.calls).toBe(1);
    // The student's retry button inside the window: still no call to Gemini.
    await expect(streamModelReply(options)).rejects.toMatchObject({ code: "rate_limited" });
    expect(state.calls).toBe(1);
  });
});
