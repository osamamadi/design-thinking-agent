import { describe, expect, it } from "vitest";
import type { ChatRequestBody, ChatStreamEvent } from "@/lib/types";
import { encodeEvent } from "./ndjson";
import { ChatSession, type ChatTransport } from "./session";

const ndjson = (events: ChatStreamEvent[]) =>
  new Response(events.map(encodeEvent).join(""), {
    headers: { "Content-Type": "application/x-ndjson" },
  });

describe("ChatSession", () => {
  it("streams a reply and collects new badges", async () => {
    const session = new ChatSession("c1");
    const transport: ChatTransport = async (body) =>
      ndjson([
        { type: "delta", text: "hi " },
        { type: "delta", text: "there" },
        { type: "done", messageId: `${body.messageId}_r`, xp: 3, unlockedBadges: ["first-answer"] },
      ]);
    await session.send("hello", transport);
    const state = session.getState();
    expect(state.isStreaming).toBe(false);
    expect(state.local.map((m) => [m.role, m.text, m.status])).toEqual([
      ["student", "hello", "complete"],
      ["companion", "hi there", "complete"],
    ]);
    expect(state.newBadges).toEqual(["first-answer"]);
    session.dismissNewBadges();
    expect(session.getState().newBadges).toEqual([]);
  });

  it("keeps the student message as failed and retries with the same messageId", async () => {
    const session = new ChatSession("c1");
    const bodies: ChatRequestBody[] = [];
    let fail = true;
    const transport: ChatTransport = async (body) => {
      bodies.push(body);
      if (fail) return ndjson([{ type: "error", code: "model_unavailable" }]);
      return ndjson([
        { type: "delta", text: "ok" },
        { type: "done", messageId: `${body.messageId}_r`, xp: 3, unlockedBadges: [] },
      ]);
    };
    await session.send("hello", transport);
    expect(session.getState().error).toBe("model_unavailable");
    expect(session.getState().local).toMatchObject([{ role: "student", status: "failed" }]);
    fail = false;
    await session.retry(transport);
    expect(bodies[1].messageId).toBe(bodies[0].messageId);
    expect(session.getState().error).toBeNull();
    expect(session.getState().local.map((m) => m.status)).toEqual(["complete", "complete"]);
  });

  it("maps a JSON pre-stream error response and a thrown network error", async () => {
    const session = new ChatSession("c1");
    await session.send(
      "x",
      async () =>
        new Response(JSON.stringify({ type: "error", code: "unauthorized" }), { status: 401 }),
    );
    expect(session.getState().error).toBe("unauthorized");
    await session.send("y", async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(session.getState().error).toBe("network");
  });

  it("stop() keeps the partial reply as stopped", async () => {
    const session = new ChatSession("c1");
    const transport: ChatTransport = async (_body, signal) => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(encodeEvent({ type: "delta", text: "part" })),
          );
          signal.addEventListener("abort", () =>
            controller.error(new DOMException("Aborted", "AbortError")),
          );
        },
      });
      return new Response(stream);
    };
    const sending = session.send("hello", transport);
    await new Promise((r) => setTimeout(r, 20));
    session.stop();
    await sending;
    expect(session.getState().local.map((m) => [m.role, m.status])).toEqual([
      ["student", "complete"],
      ["companion", "stopped"],
    ]);
    expect(session.getState().error).toBeNull();
  });

  it("maps refused requests to their codes and keeps the message for retry", async () => {
    const cases: [number, unknown, string][] = [
      [409, { type: "error", code: "reply_in_progress" }, "reply_in_progress"],
      [409, "not json", "reply_in_progress"],
      [429, { type: "error", code: "daily_limit" }, "daily_limit"],
      [429, "not json", "rate_limited"],
      [403, "not json", "forbidden"],
      [404, "not json", "not_found"],
    ];
    for (const [status, body, code] of cases) {
      const session = new ChatSession("p1");
      const transport: ChatTransport = async () =>
        new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
      await session.send("hello", transport, { pasted: true, pastedLength: 5 });
      const state = session.getState();
      expect(state.error).toBe(code);
      expect(state.failed).toMatchObject({
        text: "hello",
        meta: { pasted: true, pastedLength: 5 },
      });
      expect(state.ownMessageId).toBe(state.failed?.id);
    }
  });
});
