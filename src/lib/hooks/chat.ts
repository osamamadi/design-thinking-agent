"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { requestHeaders } from "@/lib/auth/view-as-client";
import { mergeMessages } from "@/lib/chat/merge";
import { EMPTY_SESSION, getChatSession, type ChatTransport } from "@/lib/chat/session";
import { subscribeMessages } from "@/lib/data/client";
import {
  REPLY_LOCK_TTL_MS,
  type LoadStatus,
  type Message,
  type ReplyInProgress,
  type SendMeta,
  type UseChatResult,
} from "@/lib/types";
import { useFirebaseUser } from "./auth";
import { useProject } from "./team";

const noopSubscribe = () => () => {};
const emptySnapshot = () => EMPTY_SESSION;

function codedError(code: "unauthorized"): Error & { chatErrorCode: string } {
  return Object.assign(new Error(code), { chatErrorCode: code });
}

/**
 * True while the project's reply lock is set and younger than REPLY_LOCK_TTL_MS. A timer
 * re-renders at the moment the lock goes stale (a crashed server never clears it).
 */
function useActiveLock(lock: ReplyInProgress | null): ReplyInProgress | null {
  const key = lock ? `${lock.messageId}:${lock.startedAt}` : null;
  const startedAt = lock?.startedAt ?? 0;
  const [staleKey, setStaleKey] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const remaining = startedAt + REPLY_LOCK_TTL_MS - Date.now();
    const timer = setTimeout(() => setStaleKey(key), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [key, startedAt]);
  return lock && staleKey !== key ? lock : null;
}

/**
 * Chat for the team's project: persisted messages of every member (live) + this browser's
 * optimistic/streaming local state. `busy` / `answeringForOther` follow the project's reply lock
 * (`project.replyInProgress`), so every member's composer is disabled while the companion answers.
 * The project is created with the team (POST /api/team).
 */
export function useChat(projectId: string): UseChatResult {
  const user = useFirebaseUser();
  const uid = user?.uid ?? null;
  const key = uid && projectId ? `${uid}/${projectId}` : null;

  const [persisted, setPersisted] = useState<{
    key: string;
    status: LoadStatus;
    messages: Message[];
  } | null>(null);

  useEffect(() => {
    if (!uid || !key) return;
    return subscribeMessages(
      { projectId },
      (messages) => setPersisted({ key, status: "ready", messages }),
      (error) => {
        console.error("[useChat] messages listener failed", error);
        setPersisted({ key, status: "error", messages: [] });
      },
    );
  }, [uid, projectId, key]);

  const session = useMemo(() => (key ? getChatSession(key, projectId) : null), [key, projectId]);
  const state = useSyncExternalStore(
    session?.subscribe ?? noopSubscribe,
    session?.getState ?? emptySnapshot,
    emptySnapshot,
  );

  const transport = useCallback<ChatTransport>(
    async (body, signal) => {
      if (!user) throw codedError("unauthorized");
      const token = await user.getIdToken();
      return fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...requestHeaders(token) },
        body: JSON.stringify(body),
        signal,
        cache: "no-store",
      });
    },
    [user],
  );

  const { project } = useProject(projectId);
  const lock = useActiveLock(project?.replyInProgress ?? null);
  // The lock is held for a message this browser did not send: another member is being answered.
  const answeringForOther = lock !== null && lock.messageId !== state.ownMessageId;

  const current = persisted && persisted.key === key ? persisted : null;
  const persistedMessages = current?.messages;
  const messages = useMemo(
    () => mergeMessages(persistedMessages ?? [], state.local),
    [persistedMessages, state.local],
  );

  const send = useCallback(
    async (text: string, meta?: SendMeta) => session?.send(text, transport, meta),
    [session, transport],
  );
  const retry = useCallback(async () => session?.retry(transport), [session, transport]);
  const stop = useCallback(() => session?.stop(), [session]);
  const dismissNewBadges = useCallback(() => session?.dismissNewBadges(), [session]);

  return {
    status: current?.status ?? "loading",
    messages,
    isStreaming: state.isStreaming,
    busy: state.isStreaming || lock !== null,
    answeringForOther,
    error: state.error,
    send,
    stop,
    retry,
    newBadges: state.newBadges,
    dismissNewBadges,
  };
}
