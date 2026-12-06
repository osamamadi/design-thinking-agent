// NDJSON helpers for /api/chat: one ChatStreamEvent per line. Shared by the route (encode)
// and useChat (incremental decode). Pure, no DOM or Node APIs beyond TextEncoder/Decoder.
import { BADGE_IDS, type BadgeId, type ChatErrorCode, type ChatStreamEvent } from "@/lib/types";

export const NDJSON_CONTENT_TYPE = "application/x-ndjson; charset=utf-8";

export const CHAT_ERROR_CODES: readonly ChatErrorCode[] = [
  "unauthorized",
  "rate_limited",
  "model_unavailable",
  "invalid_request",
  "network",
  "unknown",
  "forbidden",
  "not_found",
  "reply_in_progress",
  "daily_limit",
  "workshop_closed",
];

export function encodeEvent(event: ChatStreamEvent): string {
  return JSON.stringify(event) + "\n";
}

export function isChatErrorCode(value: unknown): value is ChatErrorCode {
  return typeof value === "string" && (CHAT_ERROR_CODES as readonly string[]).includes(value);
}

function isBadgeId(value: unknown): value is BadgeId {
  return typeof value === "string" && (BADGE_IDS as readonly string[]).includes(value);
}

/** Validates an unknown JSON value as a ChatStreamEvent; returns null when it is not one. */
export function toChatStreamEvent(value: unknown): ChatStreamEvent | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  switch (v.type) {
    case "delta":
      return typeof v.text === "string" ? { type: "delta", text: v.text } : null;
    case "done":
      if (typeof v.messageId !== "string" || typeof v.xp !== "number") return null;
      return {
        type: "done",
        messageId: v.messageId,
        xp: v.xp,
        unlockedBadges: Array.isArray(v.unlockedBadges) ? v.unlockedBadges.filter(isBadgeId) : [],
      };
    case "error":
      return { type: "error", code: isChatErrorCode(v.code) ? v.code : "unknown" };
    default:
      return null;
  }
}

export interface NdjsonParser {
  /** Feeds a decoded text chunk; returns the complete events it finished. */
  push(chunk: string): ChatStreamEvent[];
  /** Parses whatever is left after the stream ended (a last line without "\n"). */
  flush(): ChatStreamEvent[];
}

/** Incremental parser: chunks may split lines anywhere. Blank and malformed lines are skipped. */
export function createNdjsonParser(): NdjsonParser {
  let buffer = "";
  const parseLine = (line: string, out: ChatStreamEvent[]) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const event = toChatStreamEvent(JSON.parse(trimmed));
      if (event) out.push(event);
    } catch {
      // Malformed line: ignore it rather than breaking the whole stream.
    }
  };
  return {
    push(chunk) {
      buffer += chunk;
      const out: ChatStreamEvent[] = [];
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        parseLine(buffer.slice(0, newline), out);
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
      return out;
    },
    flush() {
      const out: ChatStreamEvent[] = [];
      parseLine(buffer, out);
      buffer = "";
      return out;
    },
  };
}

/** Reads a byte stream (fetch body) and yields events as soon as each line is complete. */
export async function* readNdjsonStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ChatStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parser = createNdjsonParser();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      yield* parser.push(decoder.decode(value, { stream: true }));
    }
    yield* parser.push(decoder.decode());
    yield* parser.flush();
  } finally {
    reader.releaseLock();
  }
}
