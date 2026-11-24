"use client";
// Mock useConversations / useConversation (UI track only).

import { useEffect, useState, useSyncExternalStore } from "react";
import type { LoadStatus, UseConversationResult, UseConversationsResult } from "@/lib/types";
import { mockFlags, mockStore } from "./store";

function useMockLoad(delay = 450): LoadStatus {
  const [status, setStatus] = useState<LoadStatus>("loading");
  useEffect(() => {
    const t = setTimeout(() => setStatus(mockFlags().error ? "error" : "ready"), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return status;
}

export function useConversations(): UseConversationsResult {
  const status = useMockLoad();
  const { conversations } = useSyncExternalStore(mockStore.subscribe, mockStore.get, mockStore.get);
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  return { status, conversations: status === "ready" ? sorted : [] };
}

export function useConversation(id: string): UseConversationResult {
  const status = useMockLoad(300);
  const { conversations } = useSyncExternalStore(mockStore.subscribe, mockStore.get, mockStore.get);
  const conversation = conversations.find((c) => c.id === id) ?? null;
  return { status, conversation: status === "ready" ? conversation : null };
}
