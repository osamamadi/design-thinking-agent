// Validation of the /api/chat request body (pure, shared by the route and the client).
import { isValidId } from "@/lib/ids";
import type { ChatRequestBody } from "@/lib/types";

export const MAX_MESSAGE_CHARS = 4000;

/** Counts code points so emoji / surrogate pairs count as one character. */
export function messageLength(text: string): number {
  return Array.from(text).length;
}

/** Returns a normalised body (text trimmed) or null when the body is not acceptable. */
export function parseChatRequestBody(value: unknown): ChatRequestBody | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!isValidId(v.conversationId) || !isValidId(v.messageId)) return null;
  if (typeof v.text !== "string") return null;
  const text = v.text.trim();
  if (text.length === 0 || messageLength(text) > MAX_MESSAGE_CHARS) return null;
  return { conversationId: v.conversationId, messageId: v.messageId, text };
}

/** Bearer token from an Authorization header value, or null. */
export function bearerToken(header: string | null): string | null {
  const match = header?.match(/^Bearer\s+(\S+)\s*$/i);
  return match?.[1] ?? null;
}
