// Test helpers for the chat turn (scripted providers, NDJSON collection). Not a test file.
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newProjectDoc } from "@/lib/data/projects";
import type { ModelChunk, ModelProvider, StreamRequest } from "@/lib/gemini/types";
import type { PromptState } from "@/lib/prompt/state";
import type { ChatRequestBody, ChatStreamEvent } from "@/lib/types";
import { createNdjsonParser } from "./ndjson";
import { startChatTurn, type ChatTurnDeps } from "./turn";

export const ref = { projectId: "p1" };
export const seed = { displayName: "Dana", email: "d@example.com", photoURL: null };

export async function collect(stream: ReadableStream<Uint8Array>): Promise<ChatStreamEvent[]> {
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

export const deltaText = (events: ChatStreamEvent[]) =>
  events.flatMap((e) => (e.type === "delta" ? [e.text] : [])).join("");

export const text = (value: string): ModelChunk => ({ type: "text", text: value });
export const call = (name: string, args: Record<string, unknown>): ModelChunk => ({
  type: "tool_call",
  name,
  args,
});

/** A scripted model: each call yields the next script (the last one repeats). */
export function scriptedProvider(...scripts: ModelChunk[][]): ModelProvider & {
  requests: StreamRequest[];
} {
  const requests: StreamRequest[] = [];
  return {
    name: "test",
    requests,
    async *stream(request) {
      const script = scripts[Math.min(requests.length, scripts.length - 1)] ?? [];
      requests.push(request);
      for (const chunk of script) yield chunk;
    },
  };
}

/** The project a team "T" (members u1 + extra) works on, as created with its team. */
export function projectSeed(fields: Record<string, unknown> = {}, memberIds = ["u1"]) {
  return {
    [paths.project(ref)]: {
      ...newProjectDoc({ teamId: "t1", workshopId: "w1", memberIds, title: "T", now: 1 }),
      ...fields,
    },
  };
}

export function setup(
  provider: ModelProvider,
  options: Partial<ChatTurnDeps> & { store?: MemoryStore } = {},
) {
  const store = options.store ?? createMemoryStore(projectSeed());
  let clock = 1000;
  const prompts: PromptState[] = [];
  const deps: ChatTurnDeps = {
    store,
    provider,
    systemPrompt: async (state) => {
      prompts.push(state);
      return "system";
    },
    now: () => (clock += 10),
    sleep: async () => {},
    ...options,
  };
  const run = (
    messageId: string,
    body: string,
    signal = new AbortController().signal,
    extra: Pick<ChatRequestBody, "pasted" | "pastedLength"> = {},
  ) =>
    startChatTurn(deps, {
      uid: "u1",
      authorName: "Dana",
      userSeed: seed,
      body: { projectId: "p1", messageId, text: body, ...extra },
      signal,
    });
  return { store, run, prompts };
}
