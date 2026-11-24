import { describe, expect, it } from "vitest";
import type { ChatStreamEvent } from "@/lib/types";
import { createNdjsonParser, encodeEvent, readNdjsonStream } from "./ndjson";

const events: ChatStreamEvent[] = [
  { type: "delta", text: "שלום " },
  { type: "delta", text: "עולם\n🙂" },
  { type: "done", messageId: "m1_r", xp: 13, unlockedBadges: ["first-answer"] },
];
const wire = events.map(encodeEvent).join("");

describe("createNdjsonParser", () => {
  it("parses complete lines", () => {
    const parser = createNdjsonParser();
    expect(parser.push(wire)).toEqual(events);
    expect(parser.flush()).toEqual([]);
  });

  it("handles chunks split at every position", () => {
    for (let i = 1; i < wire.length; i++) {
      const parser = createNdjsonParser();
      const out = [
        ...parser.push(wire.slice(0, i)),
        ...parser.push(wire.slice(i)),
        ...parser.flush(),
      ];
      expect(out).toEqual(events);
    }
  });

  it("parses a last line without a trailing newline on flush", () => {
    const parser = createNdjsonParser();
    expect(parser.push('{"type":"error","code":"rate_limited"}')).toEqual([]);
    expect(parser.flush()).toEqual([{ type: "error", code: "rate_limited" }]);
  });

  it("skips blank, malformed and unknown lines", () => {
    const parser = createNdjsonParser();
    const input =
      '\n\nnot json\n{"type":"other"}\n{"type":"delta"}\n{"type":"delta","text":"ok"}\n';
    expect(parser.push(input)).toEqual([{ type: "delta", text: "ok" }]);
  });

  it("maps unknown error codes to 'unknown' and drops unknown badge ids", () => {
    const parser = createNdjsonParser();
    const input =
      '{"type":"error","code":"secret raw message"}\n' +
      '{"type":"done","messageId":"x","xp":1,"unlockedBadges":["nope","ten-messages"]}\n';
    expect(parser.push(input)).toEqual([
      { type: "error", code: "unknown" },
      { type: "done", messageId: "x", xp: 1, unlockedBadges: ["ten-messages"] },
    ]);
  });
});

describe("readNdjsonStream", () => {
  it("decodes multi-byte characters split across byte chunks", async () => {
    const bytes = new TextEncoder().encode(wire);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 3) controller.enqueue(bytes.slice(i, i + 3));
        controller.close();
      },
    });
    const out: ChatStreamEvent[] = [];
    for await (const event of readNdjsonStream(stream)) out.push(event);
    expect(out).toEqual(events);
  });
});
