// Model provider interface used by /api/chat. Implemented by Gemini (`gemini.ts`).
import type { ChatErrorCode } from "@/lib/types";

export interface ModelTurn {
  role: "user" | "model";
  text: string;
}

/** Provider-neutral function declaration (a small JSON-schema subset: string parameters only). */
export interface ToolDeclaration {
  name: string;
  description: string;
  parameters: {
    properties: Record<string, { type: "string"; description: string; enum?: string[] }>;
    required: string[];
  };
}

/** A function call predicted by the model. `id` / `signature` are opaque provider data. */
export interface ToolCallChunk {
  type: "tool_call";
  name: string;
  args: Record<string, unknown>;
  id?: string;
  /** Gemini thought signature; must be echoed back in a follow-up request. */
  signature?: string;
}

/** Token counts the provider reported for one call (counts only, never text). */
export interface ModelUsage {
  inputTokens: number;
  outputTokens: number;
  thoughtsTokens: number;
  /** Input tokens served from Google's (implicit) cache. */
  cachedTokens: number;
}

/** The provider's latest usage report of the call (streams repeat it; the last one wins). */
export interface UsageChunk {
  type: "usage";
  usage: ModelUsage;
}

export type ModelChunk = { type: "text"; text: string } | ToolCallChunk | UsageChunk;

export interface StreamRequest {
  systemPrompt: string;
  /** Oldest first; the last turn is the student's new message. */
  history: ModelTurn[];
  /** The new student message alone (the last history turn may merge earlier unanswered ones). */
  currentText: string;
  signal: AbortSignal;
  /** Functions the model may call. */
  tools?: ToolDeclaration[];
  /**
   * DISABLED by default (one model call per message, ChatTurnDeps.toolFollowUp).
   * Follow-up request: the model answered the history with these calls and no text. The provider
   * appends them and a `{ ok: true }` response for each, and asks for text only (no new calls).
   */
  toolCalls?: ToolCallChunk[];
}

export interface ModelProvider {
  readonly name: string;
  /** Yields text and tool-call chunks. Must stop (throw an AbortError or return) once `signal` aborts. */
  stream(request: StreamRequest): AsyncIterable<ModelChunk>;
}

/**
 * Provider error with a client-safe code. `transient` decides whether it is retried;
 * `retryAfterMs` is the provider's suggested wait (quota errors), null when it gave none.
 */
export class ModelError extends Error {
  readonly retryAfterMs: number | null;

  constructor(
    readonly code: ChatErrorCode,
    readonly transient: boolean,
    message: string,
    options?: { cause?: unknown; retryAfterMs?: number | null },
  ) {
    super(message, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = "ModelError";
    this.retryAfterMs = options?.retryAfterMs ?? null;
  }
}
