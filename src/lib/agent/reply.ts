// Streams one model reply with tools: text is forwarded as it arrives, tool calls and the token
// usage are collected silently. ONE model call per student message: when the model calls tools
// but writes no text, the chat turn shows a fixed question (src/lib/chat/fallback-reply.ts).
// DISABLED (docs/DISABLED-FEATURES-token-work.md): with `followUp` on, ONE follow-up call
// (function responses `{ ok: true }`) gets the text instead. Framework-free.
import { modelRetryDelay } from "@/lib/gemini/errors";
import type { ModelProvider, ModelUsage, StreamRequest, ToolCallChunk } from "@/lib/gemini/types";
import { withRetry, type RetryOptions } from "@/lib/retry";

export interface ReplyOptions {
  provider: ModelProvider;
  request: StreamRequest;
  /** Make a second call for the text after a tools-only reply. Production: false. */
  followUp: boolean;
  onText: (text: string) => void;
  sleep?: RetryOptions["sleep"];
  log: (message: string, details?: Record<string, unknown>) => void;
  describe: (error: unknown) => Record<string, unknown>;
}

export interface ModelReply {
  text: string;
  /** Tool calls of the first response (the follow-up may not add any). */
  toolCalls: ToolCallChunk[];
  aborted: boolean;
  followedUp: boolean;
  /** Token usage of each model call of this reply, in order (null = the provider sent none). */
  usage: (ModelUsage | null)[];
}

export function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error && (error.name === "AbortError" || error.name === "APIUserAbortError")
  );
}

async function streamOnce(options: ReplyOptions, request: StreamRequest) {
  const { signal } = request;
  // Retry only until the first chunk: open the stream and wait for its first chunk.
  const first = await withRetry(
    async () => {
      const iterator = options.provider.stream(request)[Symbol.asyncIterator]();
      return { iterator, result: await iterator.next() };
    },
    {
      signal,
      sleep: options.sleep,
      // Quota / rate limit: at most one retry, and only after a tiny wait (never hammer Gemini).
      retryDelay: modelRetryDelay,
      onRetry: (error, attempt, delayMs) =>
        options.log("chat: transient model error, retrying", {
          attempt,
          delayMs,
          error: options.describe(error),
        }),
    },
  );

  let text = "";
  const toolCalls: ToolCallChunk[] = [];
  let usage: ModelUsage | null = null;
  let result = first.result;
  try {
    while (!result.done) {
      const chunk = result.value;
      if (chunk.type === "text") {
        text += chunk.text;
        options.onText(chunk.text);
      } else if (chunk.type === "usage") {
        usage = chunk.usage;
      } else {
        toolCalls.push(chunk);
      }
      if (signal.aborted) break;
      result = await first.iterator.next();
    }
  } catch (error) {
    if (!isAbortError(error) && !signal.aborted) throw error;
  }
  if (signal.aborted) await first.iterator.return?.();
  return { text, toolCalls, aborted: signal.aborted, usage };
}

export async function streamModelReply(options: ReplyOptions): Promise<ModelReply> {
  const { usage, ...first } = await streamOnce(options, options.request);
  if (first.aborted || first.text.trim() || first.toolCalls.length === 0 || !options.followUp) {
    return { ...first, followedUp: false, usage: [usage] };
  }
  const second = await streamOnce(options, { ...options.request, toolCalls: first.toolCalls });
  if (second.toolCalls.length > 0) {
    options.log("chat: follow-up returned tool calls, ignored", {
      names: second.toolCalls.map((c) => c.name),
    });
  }
  return {
    text: second.text,
    toolCalls: first.toolCalls,
    aborted: second.aborted,
    followedUp: true,
    usage: [usage, second.usage],
  };
}
