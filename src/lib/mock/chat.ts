"use client";
// Mock useChat (UI track only). Simulates: optimistic student message, typing delay,
// token-by-token streaming, stop, a failure when the text contains "[[fail]]"
// (retry then succeeds), and badge unlocks on the 1st and 10th student message.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { BadgeId, ChatErrorCode, ChatMessage, Conversation, UseChatResult } from "@/lib/types";
import { MOCK_REPLY } from "./data";
import { mockFlags, mockStore, unlockBadges, wait } from "./store";

const FAIL_MARK = "[[fail]]";
let seq = 0;
const newId = () => `mock-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function useChat(conversationId: string): UseChatResult {
  const persisted = useSyncExternalStore(mockStore.subscribe, mockStore.get, mockStore.get)
    .messages[conversationId];
  const [status, setStatus] = useState<UseChatResult["status"]>("loading");
  const [local, setLocal] = useState<ChatMessage[]>([]);
  const [isStreaming, setStreaming] = useState(false);
  const [error, setError] = useState<ChatErrorCode | null>(null);
  const [newBadges, setNewBadges] = useState<BadgeId[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const failedOnce = useRef(new Set<string>());
  const lastFailed = useRef<{ id: string; text: string } | null>(null);
  const localRef = useRef<ChatMessage[]>([]);
  useEffect(() => {
    localRef.current = local;
  }, [local]);

  useEffect(() => {
    const t = setTimeout(() => setStatus(mockFlags().error ? "error" : "ready"), 300);
    return () => clearTimeout(t);
  }, [conversationId]);

  useEffect(() => () => clearTimer(timer), []);

  const run = useCallback(
    async (messageId: string, text: string) => {
      setError(null);
      setStreaming(true);
      upsertLocal(setLocal, {
        id: messageId,
        role: "student",
        text,
        createdAt: Date.now(),
        status: "sending",
      });
      await wait(900); // typing indicator shows here (isStreaming, no companion message yet)

      if (text.includes(FAIL_MARK) && !failedOnce.current.has(messageId)) {
        failedOnce.current.add(messageId);
        lastFailed.current = { id: messageId, text };
        upsertLocal(setLocal, (m) => (m.id === messageId ? { ...m, status: "failed" } : m));
        setStreaming(false);
        setError("model_unavailable");
        return;
      }
      lastFailed.current = null;
      const studentAt = Date.now();
      persistStudent(conversationId, messageId, text, studentAt);
      setLocal((l) => l.filter((m) => m.id !== messageId));

      const replyId = newId();
      const tokens = MOCK_REPLY.match(/\s*\S+/g) ?? [];
      let i = 0;
      const reply: ChatMessage = {
        id: replyId,
        role: "companion",
        text: "",
        createdAt: Date.now(),
        status: "streaming",
      };
      setLocal((l) => [...l, reply]);
      timer.current = setInterval(() => {
        i += 1;
        const partial = tokens.slice(0, i).join("");
        if (i >= tokens.length) {
          clearTimer(timer);
          finishReply(conversationId, { ...reply, text: partial, status: "complete" });
          setLocal((l) => l.filter((m) => m.id !== replyId));
          setStreaming(false);
          setNewBadges(awardBadges());
          return;
        }
        setLocal((l) => l.map((m) => (m.id === replyId ? { ...m, text: partial } : m)));
      }, 45);
    },
    [conversationId],
  );

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;
      await run(newId(), trimmed);
    },
    [isStreaming, run],
  );

  const retry = useCallback(async () => {
    const f = lastFailed.current;
    if (f) await run(f.id, f.text);
  }, [run]);

  const stop = useCallback(() => {
    if (!timer.current) return;
    clearTimer(timer);
    // Side effects stay outside state updaters (StrictMode runs updaters twice).
    const streaming = localRef.current.find((m) => m.status === "streaming");
    if (streaming) finishReply(conversationId, { ...streaming, status: "stopped" });
    setLocal((l) => l.filter((m) => m.status !== "streaming"));
    setStreaming(false);
  }, [conversationId]);

  const dismissNewBadges = useCallback(() => setNewBadges([]), []);
  const messages: ChatMessage[] = [...(persisted ?? []), ...local];
  return {
    status,
    messages: status === "ready" ? messages : [],
    isStreaming,
    error,
    send,
    stop,
    retry,
    newBadges,
    dismissNewBadges,
  };
}

function clearTimer(timer: React.RefObject<ReturnType<typeof setInterval> | null>) {
  if (timer.current) clearInterval(timer.current);
  timer.current = null;
}

function upsertLocal(
  set: React.Dispatch<React.SetStateAction<ChatMessage[]>>,
  next: ChatMessage | ((m: ChatMessage) => ChatMessage),
) {
  set((l) => {
    if (typeof next === "function") return l.map(next);
    return l.some((m) => m.id === next.id)
      ? l.map((m) => (m.id === next.id ? next : m))
      : [...l, next];
  });
}

function persistStudent(conversationId: string, id: string, text: string, at: number) {
  const words = text.split(/\s+/).filter(Boolean).length;
  mockStore.set((s) => {
    const existing = s.conversations.find((c) => c.id === conversationId);
    const base: Conversation = existing ?? {
      id: conversationId,
      title: text.slice(0, 40),
      createdAt: at,
      updatedAt: at,
      messageCount: 0,
      stage: "empathy",
      completedStages: [],
      xp: 0,
    };
    const updated: Conversation = {
      ...base,
      updatedAt: at,
      messageCount: base.messageCount + 1,
      xp: Math.min(100, base.xp + (words >= 12 ? 10 : 3)),
    };
    return {
      ...s,
      user: { ...s.user, stats: { studentMessages: s.user.stats.studentMessages + 1 } },
      conversations: [updated, ...s.conversations.filter((c) => c.id !== conversationId)],
      messages: {
        ...s.messages,
        [conversationId]: [
          ...(s.messages[conversationId] ?? []),
          { id, role: "student", text, createdAt: at, status: "complete" },
        ],
      },
    };
  });
}

function finishReply(conversationId: string, msg: ChatMessage) {
  const status = msg.status === "stopped" ? "stopped" : "complete";
  mockStore.set((s) => ({
    ...s,
    conversations: s.conversations.map((c) =>
      c.id === conversationId
        ? { ...c, messageCount: c.messageCount + 1, updatedAt: Date.now() }
        : c,
    ),
    messages: {
      ...s.messages,
      [conversationId]: [...(s.messages[conversationId] ?? []), { ...msg, status }],
    },
  }));
}

function awardBadges(): BadgeId[] {
  const { user } = mockStore.get();
  const unlocked = unlockBadges(user, user.stats.studentMessages);
  if (unlocked.length) {
    const at = Date.now();
    mockStore.set((s) => ({
      ...s,
      user: {
        ...s.user,
        badges: {
          ...s.user.badges,
          ...Object.fromEntries(unlocked.map((b) => [b, { unlockedAt: at }])),
        },
      },
    }));
  }
  return unlocked;
}
