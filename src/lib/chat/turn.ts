// One chat turn on the server: take the reply lock + check the daily limit and save the student
// message (one transaction, before the stream), build the layered system prompt from the stage
// state, stream the model (text + tool calls), save the reply, the stage counters and the tool
// effects in one transaction, and always release the lock. Framework-free (no Next / Firebase imports) so it runs
// against the in-memory store and a scripted provider in tests. The route only adds auth and
// the real dependencies.
import { toolsForStage } from "@/lib/agent/tools";
import { isAbortError, streamModelReply, type ModelReply } from "@/lib/agent/reply";
import { beginTurn, releaseReplyLock } from "@/lib/data/begin-turn";
import { createBriefRepository } from "@/lib/data/briefs";
import { createMessageRepository, HISTORY_LIMIT } from "@/lib/data/messages";
import type { ProjectRef } from "@/lib/data/paths";
import type { DocStore } from "@/lib/data/store";
import { completeTurn } from "@/lib/data/turns";
import type { UserSeed } from "@/lib/data/users";
import {
  ModelError,
  type ModelProvider,
  type ModelUsage,
  type ToolCallChunk,
} from "@/lib/gemini/types";
import { companionMessageId } from "@/lib/ids";
import { BRIEF_IN_PROMPT, promptStateFor, type PromptState } from "@/lib/prompt/state";
import type { RetryOptions } from "@/lib/retry";
import { isQuestionAnswered, previousCompanionText } from "@/lib/stage/intensity";
import type { StudentText } from "@/lib/stage/text-match";
import type { ChatErrorCode, ChatRequestBody, ChatStreamEvent, Message } from "@/lib/types";
import { fallbackReply } from "./fallback-reply";
import { toModelHistory } from "./history";
import { encodeEvent } from "./ndjson";
import { isMostlyPasted } from "./paste";

export { isAbortError };

export interface ChatTurnDeps {
  store: DocStore;
  provider: ModelProvider;
  /** Builds the system prompt for this turn's stage state (src/lib/prompt buildSystemPrompt). */
  systemPrompt: (state: PromptState) => Promise<string>;
  /**
   * DISABLED by default (one model call per message; docs/DISABLED-FEATURES-token-work.md).
   * When true and the model calls tools but writes no text, make ONE follow-up call to get the
   * text. When false (default), the reply is a fixed question matched to what was saved.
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
  /** Shown to the team on the student message (the user's displayName, fallback email prefix). */
  authorName: string;
  userSeed: UserSeed;
  body: ChatRequestBody;
  /** Aborts when the client disconnects or presses stop. */
  signal: AbortSignal;
}

/** A turn refused before the stream starts; the route answers with this code as JSON. */
export class ChatTurnError extends Error {
  constructor(readonly code: ChatErrorCode) {
    super(code);
    this.name = "ChatTurnError";
  }
}

export function toErrorCode(error: unknown): ChatErrorCode {
  return error instanceof ModelError || error instanceof ChatTurnError ? error.code : "unknown";
}

/**
 * Pre-stream work (membership, replay check, reply lock, daily limit, saving the student message)
 * happens before this resolves, so a refusal rejects with a ChatTurnError and the route answers
 * with a JSON error status; a refused request leaves no student message.
 * The returned stream emits NDJSON ChatStreamEvents.
 */
export async function startChatTurn(
  deps: ChatTurnDeps,
  input: ChatTurnInput,
): Promise<ReadableStream<Uint8Array>> {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? (() => {});
  const ref: ProjectRef = { projectId: input.body.projectId };
  const messages = createMessageRepository(deps.store);

  const startedAt = now();
  const begin = await beginTurn(deps.store, {
    ref,
    uid: input.uid,
    authorName: input.authorName,
    messageId: input.body.messageId,
    text: input.body.text,
    pasted: input.body.pasted ?? false,
    pastedLength: input.body.pastedLength ?? 0,
    now: startedAt,
  });
  if (begin.kind === "refused") throw new ChatTurnError(begin.code);
  const { student, project } = begin;
  const replyId = companionMessageId(student.id);
  const existingReply = begin.kind === "replay" ? begin.reply : null;

  const abort = new AbortController();
  const onClientAbort = () => abort.abort();
  if (input.signal.aborted) abort.abort();
  else input.signal.addEventListener("abort", onClientAbort, { once: true });

  const encoder = new TextEncoder();
  let closed = false;
  /** The brief version this turn's prompt was built with, and whether it asked the origin question. */
  let turnBrief: { versionId: string | null; originQuestionDue: boolean } = {
    versionId: null,
    originQuestionDue: false,
  };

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
          emit({ type: "delta", text: existingReply.text });
          emit({ type: "done", messageId: replyId, xp: project.xp, unlockedBadges: [] });
          return;
        }
        const recent = await messages.listRecent(ref, HISTORY_LIMIT);
        const questionAnswered = isQuestionAnswered(
          student.text,
          previousCompanionText(recent, student),
        );
        const recentStudentMessages = recentStudentMessagesOf(recent, student);
        // DISABLED (docs/DISABLED-FEATURES-token-work.md): the brief is only read for the prompt
        // when BRIEF_IN_PROMPT is on. Then it is exactly the version the turn's project snapshot
        // points to, so the prompt and the recorded id always agree (versions are never changed).
        const brief =
          BRIEF_IN_PROMPT && project.brief
            ? await createBriefRepository(deps.store).version(ref, project.brief.versionId)
            : null;
        const pasted = isMostlyPasted(
          student.text,
          input.body.pasted ?? false,
          input.body.pastedLength ?? 0,
        );
        const promptState = promptStateFor(
          project,
          questionAnswered,
          recentStudentMessages,
          brief,
          pasted,
        );
        turnBrief = {
          versionId: brief?.versionId ?? null,
          originQuestionDue: promptState.originQuestionDue,
        };
        const systemPrompt = await deps.systemPrompt(promptState);

        const reply = await streamModelReply({
          provider: deps.provider,
          request: {
            systemPrompt,
            history: toModelHistory(recent, student),
            currentText: student.text,
            signal: abort.signal,
            tools: toolsForStage(project.stage),
          },
          followUp: deps.toolFollowUp ?? false,
          onText: (text) => emit({ type: "delta", text }),
          sleep: deps.sleep,
          log,
          describe,
        });
        deps.onModelReply?.(reply);
        const usage = reply.usage.flatMap((u, i) => (u ? [{ call: i + 1, usage: u }] : []));
        for (const { call, usage: u } of usage) {
          // Counts only, never text.
          log("[usage]", { stage: project.stage, call, ...u });
        }

        if (reply.aborted) {
          if (reply.text)
            await saveTurn(
              reply.text,
              "stopped",
              questionAnswered,
              [],
              recentStudentMessages,
              usage,
            );
          return;
        }
        // Tools but no text: a fixed question matched to what was saved (no second model call).
        const toolsOnly = !reply.text.trim() && reply.toolCalls.length > 0;
        if (!reply.text.trim() && !toolsOnly)
          throw new ModelError("model_unavailable", false, "Empty model reply");
        const turn = await saveTurn(
          reply.text,
          "complete",
          questionAnswered,
          reply.toolCalls,
          recentStudentMessages,
          usage,
        );
        for (const ignored of turn.tools?.ignored ?? []) {
          log("chat: ignored invalid tool call", { name: ignored.name, reason: ignored.reason });
        }
        if (toolsOnly) emit({ type: "delta", text: turn.companionText });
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
        recentStudentMessages: StudentText[],
        usage: { call: number; usage: ModelUsage }[],
      ) =>
        completeTurn(deps.store, {
          fallbackText: (tools) => fallbackReply(tools?.applied ?? []),
          usage,
          ref,
          uid: input.uid,
          studentMessageId: student.id,
          studentText: student.text,
          companionText: text,
          status,
          userSeed: input.userSeed,
          now: Math.max(now(), startedAt + 1),
          questionAnswered,
          toolCalls,
          recentStudentTexts: recentStudentMessages.map((m) => m.text),
          recentStudentMessages,
          briefVersionId: turnBrief.versionId,
          originQuestionDue: turnBrief.originQuestionDue,
        });

      // Every exit (saved reply, error, abort, model failure) releases the lock if it is still
      // ours; completeTurn already cleared it on success, so this is then a no-op.
      const release = async () => {
        if (begin.kind !== "start") return;
        try {
          await releaseReplyLock(deps.store, ref, student.id);
        } catch (error) {
          log("chat: could not release the reply lock", { error: describe(error) });
        }
      };

      run()
        .catch((error: unknown) => {
          if (abort.signal.aborted && isAbortError(error)) return;
          log("chat: turn failed", { error: describe(error) });
          emit({ type: "error", code: toErrorCode(error) });
        })
        .finally(() => release().finally(finish));
    },
    cancel() {
      closed = true;
      abort.abort();
    },
  });
}

/** Student messages up to and including the current one, oldest first, with their authors. */
function recentStudentMessagesOf(recent: Message[], current: Message): StudentText[] {
  const before = recent.filter(
    (m) => m.role === "student" && m.id !== current.id && m.createdAt <= current.createdAt,
  );
  return [...before, current].map((m) =>
    m.authorName ? { text: m.text, authorName: m.authorName } : { text: m.text },
  );
}

/** Safe error summary for server logs (no request data, no secrets). */
export function describe(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) return { value: String(error) };
  const e = error as Error & { status?: unknown; code?: unknown };
  return { name: e.name, message: e.message, status: e.status, code: e.code };
}
