"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { mergeMessages } from "@/lib/chat/merge";
import { EMPTY_SESSION, getChatSession, type ChatTransport } from "@/lib/chat/session";
import { subscribeMessages } from "@/lib/data/client";
import { refreshDevMock } from "@/lib/data/mock-client";
import { isDevMock } from "@/lib/dev-mock/enabled";
import type { LoadStatus, Message, UseChatResult } from "@/lib/types";
import { useFirebaseUser } from "./auth";

const noopSubscribe = () => () => {};
const emptySnapshot = () => EMPTY_SESSION;

function codedError(code: "unauthorized"): Error & { chatErrorCode: string } {
  return Object.assign(new Error(code), { chatErrorCode: code });
}

/**
 * Chat for one conversation: persisted messages (live) + optimistic/streaming local state.
 * `conversationId` is generated on the client for a new chat; it is saved on the first message.
 */
export function useChat(conversationId: string): UseChatResult {
  const user = useFirebaseUser();
  const uid = user?.uid ?? null;
  const key = uid && conversationId ? `${uid}/${conversationId}` : null;

  const [persisted, setPersisted] = useState<{
    key: string;
    status: LoadStatus;
    messages: Message[];
  } | null>(null);

  useEffect(() => {
    if (!uid || !key) return;
    return subscribeMessages(
      { uid, conversationId },
      (messages) => setPersisted({ key, status: "ready", messages }),
      (error) => {
        console.error("[useChat] messages listener failed", error);
        setPersisted({ key, status: "error", messages: [] });
      },
    );
  }, [uid, conversationId, key]);

  const session = useMemo(
    () => (key ? getChatSession(key, conversationId) : null),
    [key, conversationId],
  );
  const state = useSyncExternalStore(
    session?.subscribe ?? noopSubscribe,
    session?.getState ?? emptySnapshot,
    emptySnapshot,
  );

  const transport = useCallback<ChatTransport>(
    async (body, signal) => {
      if (!user) throw codedError("unauthorized");
      const token = await user.getIdToken();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
        signal,
        cache: "no-store",
      });
      // Dev mock mode: the server has saved the student message by now; show it without a poll delay.
      if (isDevMock()) void refreshDevMock();
      return response;
    },
    [user],
  );

  const current = persisted && persisted.key === key ? persisted : null;
  const persistedMessages = current?.messages;
  const messages = useMemo(
    () => mergeMessages(persistedMessages ?? [], state.local),
    [persistedMessages, state.local],
  );

  const send = useCallback(
    async (text: string) => session?.send(text, transport),
    [session, transport],
  );
  const retry = useCallback(async () => session?.retry(transport), [session, transport]);
  const stop = useCallback(() => session?.stop(), [session]);
  const dismissNewBadges = useCallback(() => session?.dismissNewBadges(), [session]);

  return {
    status: current?.status ?? "loading",
    messages,
    isStreaming: state.isStreaming,
    error: state.error,
    send,
    stop,
    retry,
    newBadges: state.newBadges,
    dismissNewBadges,
  };
}
