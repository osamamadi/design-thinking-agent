// Client chat session per project: optimistic student message, streaming reply, stop,
// failure + retry with the same messageId, new badges. Kept outside React (module-level map)
// so an in-flight reply survives a remount (e.g. navigating away and back to the chat).
import { companionMessageId, newId } from "@/lib/ids";
import type { BadgeId, ChatErrorCode, ChatMessage, ChatRequestBody, SendMeta } from "@/lib/types";
import { isChatErrorCode, readNdjsonStream } from "./ndjson";

export interface ChatSessionState {
  local: ChatMessage[];
  isStreaming: boolean;
  error: ChatErrorCode | null;
  failed: { id: string; text: string; meta?: SendMeta } | null;
  newBadges: BadgeId[];
  /**
   * The latest student message THIS browser sent (kept after the reply, so the lock snapshot that
   * arrives just after `done` is never mistaken for another member's message).
   */
  ownMessageId: string | null;
}

/** Sends the request (adds the ID token). Throw an error with `chatErrorCode` to report a code. */
export type ChatTransport = (body: ChatRequestBody, signal: AbortSignal) => Promise<Response>;

export const EMPTY_SESSION: ChatSessionState = {
  local: [],
  isStreaming: false,
  error: null,
  failed: null,
  newBadges: [],
  ownMessageId: null,
};

async function responseErrorCode(response: Response): Promise<ChatErrorCode> {
  try {
    const data = (await response.json()) as { code?: unknown };
    if (isChatErrorCode(data.code)) return data.code;
  } catch {
    // not JSON
  }
  if (response.status === 400) return "invalid_request";
  if (response.status === 401) return "unauthorized";
  if (response.status === 403) return "forbidden";
  if (response.status === 404) return "not_found";
  if (response.status === 409) return "reply_in_progress";
  // A 429 without a known code is the model provider's rate limit (the team limit says daily_limit).
  if (response.status === 429) return "rate_limited";
  return response.status >= 500 ? "model_unavailable" : "unknown";
}

function thrownErrorCode(error: unknown): ChatErrorCode {
  const code = (error as { chatErrorCode?: unknown } | null)?.chatErrorCode;
  return isChatErrorCode(code) ? code : "network";
}

export class ChatSession {
  private state: ChatSessionState = EMPTY_SESSION;
  private listeners = new Set<() => void>();
  private controller: AbortController | null = null;

  constructor(
    readonly projectId: string,
    private readonly now: () => number = Date.now,
  ) {}

  getState = (): ChatSessionState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private update(fn: (s: ChatSessionState) => ChatSessionState) {
    this.state = fn(this.state);
    for (const listener of this.listeners) listener();
  }

  private upsertLocal(message: ChatMessage) {
    this.update((s) => ({
      ...s,
      local: [...s.local.filter((m) => m.id !== message.id), message],
    }));
  }

  private removeLocal(id: string) {
    this.update((s) => ({ ...s, local: s.local.filter((m) => m.id !== id) }));
  }

  async send(text: string, transport: ChatTransport, meta?: SendMeta): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed || this.state.isStreaming) return;
    await this.run(newId(), trimmed, transport, meta);
  }

  async retry(transport: ChatTransport): Promise<void> {
    const failed = this.state.failed;
    if (!failed || this.state.isStreaming) return;
    await this.run(failed.id, failed.text, transport, failed.meta);
  }

  stop() {
    this.controller?.abort();
  }

  dismissNewBadges() {
    if (this.state.newBadges.length) this.update((s) => ({ ...s, newBadges: [] }));
  }

  private async run(messageId: string, text: string, transport: ChatTransport, meta?: SendMeta) {
    const replyId = companionMessageId(messageId);
    const createdAt = this.state.local.find((m) => m.id === messageId)?.createdAt ?? this.now();
    const controller = new AbortController();
    this.controller = controller;
    this.update((s) => ({
      ...s,
      isStreaming: true,
      error: null,
      failed: null,
      ownMessageId: messageId,
    }));
    this.upsertLocal({ id: messageId, role: "student", text, createdAt, status: "sending" });

    let reply = "";
    const setReply = (status: ChatMessage["status"]) =>
      this.upsertLocal({
        id: replyId,
        role: "companion",
        text: reply,
        createdAt: this.now(),
        status,
      });
    const fail = (code: ChatErrorCode) => {
      this.removeLocal(replyId);
      this.upsertLocal({ id: messageId, role: "student", text, createdAt, status: "failed" });
      this.update((s) => ({ ...s, error: code, failed: { id: messageId, text, meta } }));
    };
    const stopped = () => {
      this.upsertLocal({ id: messageId, role: "student", text, createdAt, status: "complete" });
      if (reply) setReply("stopped");
      else this.removeLocal(replyId);
    };

    try {
      const response = await transport(
        {
          projectId: this.projectId,
          messageId,
          text,
          pasted: meta?.pasted ?? false,
          pastedLength: meta?.pasted ? meta.pastedLength : 0,
        },
        controller.signal,
      );
      if (!response.ok || !response.body) return fail(await responseErrorCode(response));
      let finished = false;
      for await (const event of readNdjsonStream(response.body)) {
        if (event.type === "delta") {
          if (!reply) {
            this.upsertLocal({
              id: messageId,
              role: "student",
              text,
              createdAt,
              status: "complete",
            });
          }
          reply += event.text;
          setReply("streaming");
        } else if (event.type === "done") {
          finished = true;
          setReply("complete");
          if (event.unlockedBadges.length) {
            this.update((s) => ({
              ...s,
              newBadges: [...new Set([...s.newBadges, ...event.unlockedBadges])],
            }));
          }
        } else {
          return fail(event.code);
        }
      }
      if (!finished) {
        if (controller.signal.aborted) stopped();
        else fail("network");
      }
    } catch (error) {
      if (controller.signal.aborted) stopped();
      else fail(thrownErrorCode(error));
    } finally {
      if (this.controller === controller) this.controller = null;
      this.update((s) => ({ ...s, isStreaming: false }));
    }
  }
}

const sessions = new Map<string, ChatSession>();

/** One session per `${uid}/${projectId}` for the lifetime of the page. */
export function getChatSession(key: string, projectId: string): ChatSession {
  let session = sessions.get(key);
  if (!session) {
    session = new ChatSession(projectId);
    sessions.set(key, session);
  }
  return session;
}
