// One chat turn on the server: save the student message, build the layered system prompt from
// the stage state, stream the model (text + tool calls), save the reply, the stage counters and
// the tool effects in one transaction. Framework-free (no Next / Firebase imports) so it runs
// against the in-memory store and a scripted provider in tests. The route only adds auth and
// the real dependencies.
import { TOOL_DECLARATIONS } from "@/lib/agent/tools";
import { isAbortError, streamModelReply, type ModelReply } from "@/lib/agent/reply";
import { createConversationRepository } from "@/lib/data/conversations";
import { createMessageRepository, HISTORY_LIMIT } from "@/lib/data/messages";
import type { ConversationRef } from "@/lib/data/paths";
import type { DocStore } from "@/lib/data/store";
import { completeTurn } from "@/lib/data/turns";
import type { UserSeed } from "@/lib/data/users";
import { ModelError, type ModelProvider, type ToolCallChunk } from "@/lib/gemini/types";
import { companionMessageId } from "@/lib/ids";
import { promptStateFor, type PromptState } from "@/lib/prompt/state";
import type { RetryOptions } from "@/lib/retry";
import { isQuestionAnswered, previousCompanionText } from "@/lib/stage/intensity";
import type { ChatErrorCode, ChatRequestBody, ChatStreamEvent, Message } from "@/lib/types";
import { toModelHistory } from "./history";
import { encodeEvent } from "./ndjson";

export { isAbortError };

export interface ChatTurnDeps {
  store: DocStore;
  provider: ModelProvider;
  /** Builds the system prompt for this turn's stage state (src/lib/prompt buildSystemPrompt). */
  systemPrompt: (state: PromptState) => Promise<string>;
  /**
   * When the model calls tools but writes no text, make ONE follow-up call to get the text.
   * Default true; the evals turn it off (the turn then fails with an empty reply).
   */
  toolFollowUp?: boolean;
  /** Observer for the raw model reply (evals); called before the turn is saved. */
  onModelReply?: (reply: ModelReply) => void;
  now?: () => number;
  sleep?: RetryOptions["sleep"];
  /** Server-side logging only; never sent to the client. */
  log?: (message: string, details?: Record<string, unknown>) => void;
}

export interface ChatTurnInput {
  uid: string;
  userSeed: UserSeed;
  body: ChatRequestBody;
  /** Aborts when the client disconnects or presses stop. */
  signal: AbortSignal;
}

export function toErrorCode(error: unknown): ChatErrorCode {
  return error instanceof ModelError ? error.code : "unknown";
}

/**
 * Pre-stream work (create conversation, upsert the student message) happens before this
 * resolves, so a failure there rejects and the route answers with a JSON error.
 * The returned stream emits NDJSON ChatStreamEvents.
 */
export async function startChatTurn(
  deps: ChatTurnDeps,
  input: ChatTurnInput,
): Promise<ReadableStream<Uint8Array>> {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? (() => {});
  const ref: ConversationRef = { uid: input.uid, conversationId: input.body.conversationId };
  const messages = createMessageRepository(deps.store);
  const conversations = createConversationRepository(deps.store);

  const startedAt = now();
  const { conversation } = await conversations.ensure(ref, {
    firstMessageText: input.body.text,
    now: startedAt,
  });
  const { message: student } = await messages.upsertStudent(ref, {
    id: input.body.messageId,
    text: input.body.text,
    now: startedAt,
  });
  const replyId = companionMessageId(student.id);
  const existingReply = await messages.get(ref, replyId);

  const abort = new AbortController();
  const onClientAbort = () => abort.abort();
  if (input.signal.aborted) abort.abort();
  else input.signal.addEventListener("abort", onClientAbort, { once: true });

  const encoder = new TextEncoder();
  let closed = false;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      const emit = (event: ChatStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(encodeEvent(event)));
        } catch {
          closed = true;
        }
      };
      const finish = () => {
        input.signal.removeEventListener("abort", onClientAbort);
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed by the consumer
        }
      };

      const run = async () => {
        if (existingReply) {
          // Idempotent resend of an answered message: replay the saved reply, count nothing.
          const saved = await conversations.get(ref);
          emit({ type: "delta", text: existingReply.text });
          emit({ type: "done", messageId: replyId, xp: saved?.xp ?? 0, unlockedBadges: [] });
          return;
        }
        const recent = await messages.listRecent(ref, HISTORY_LIMIT);
        const questionAnswered = isQuestionAnswered(
          student.text,
          previousCompanionText(recent, student),
        );
        const recentStudentTexts = recentStudentTextsOf(recent, student);
        const systemPrompt = await deps.systemPrompt(
          promptStateFor(conversation, questionAnswered, recentStudentTexts),
        );

        const reply = await streamModelReply({
          provider: deps.provider,
          request: {
            systemPrompt,
            history: toModelHistory(recent, student),
            currentText: student.text,
            signal: abort.signal,
            tools: TOOL_DECLARATIONS,
          },
          followUp: deps.toolFollowUp ?? true,
          onText: (text) => emit({ type: "delta", text }),
          sleep: deps.sleep,
          log,
          describe,
        });
        deps.onModelReply?.(reply);

        if (reply.aborted) {
          if (reply.text)
            await saveTurn(reply.text, "stopped", questionAnswered, [], recentStudentTexts);
          return;
        }
        if (!reply.text.trim())
          throw new ModelError("model_unavailable", false, "Empty model reply");
        const turn = await saveTurn(
          reply.text,
          "complete",
          questionAnswered,
          reply.toolCalls,
          recentStudentTexts,
        );
        for (const ignored of turn.tools?.ignored ?? []) {
          log("chat: ignored invalid tool call", { name: ignored.name, reason: ignored.reason });
        }
        emit({
          type: "done",
          messageId: replyId,
          xp: turn.xp,
          unlockedBadges: turn.unlockedBadges,
        });
      };

      const saveTurn = (
        text: string,
        status: "complete" | "stopped",
        questionAnswered: boolean,
        toolCalls: ToolCallChunk[],
        recentStudentTexts: string[],
      ) =>
        completeTurn(deps.store, {
          ref,
          studentMessageId: student.id,
          studentText: student.text,
          companionText: text,
          status,
          userSeed: input.userSeed,
          now: Math.max(now(), startedAt + 1),
          questionAnswered,
          toolCalls,
          recentStudentTexts,
        });

      run()
        .catch((error: unknown) => {
          if (abort.signal.aborted && isAbortError(error)) return;
          log("chat: turn failed", { error: describe(error) });
          emit({ type: "error", code: toErrorCode(error) });
        })
        .finally(finish);
    },
    cancel() {
      closed = true;
      abort.abort();
    },
  });
}

/** Student messages up to and including the current one, oldest first (text only). */
function recentStudentTextsOf(recent: Message[], current: Message): string[] {
  const before = recent.filter(
    (m) => m.role === "student" && m.id !== current.id && m.createdAt <= current.createdAt,
  );
  return [...before.map((m) => m.text), current.text];
}

/** Safe error summary for server logs (no request data, no secrets). */
export function describe(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) return { value: String(error) };
  const e = error as Error & { status?: unknown; code?: unknown };
  return { name: e.name, message: e.message, status: e.status, code: e.code };
}
