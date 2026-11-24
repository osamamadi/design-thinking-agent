"use client";

import { useEffect, useState } from "react";
import { subscribeConversation, subscribeConversations } from "@/lib/data/client";
import type {
  Conversation,
  LoadStatus,
  UseConversationResult,
  UseConversationsResult,
} from "@/lib/types";
import { useFirebaseUser } from "./auth";

interface Keyed<T> {
  key: string;
  status: LoadStatus;
  data: T;
}

/** Live list of the signed-in user's conversations, newest first. */
export function useConversations(): UseConversationsResult {
  const uid = useFirebaseUser()?.uid ?? null;
  const [state, setState] = useState<Keyed<Conversation[]> | null>(null);

  useEffect(() => {
    if (!uid) return;
    return subscribeConversations(
      uid,
      (data) => setState({ key: uid, status: "ready", data }),
      (error) => {
        console.error("[useConversations] listener failed", error);
        setState({ key: uid, status: "error", data: [] });
      },
    );
  }, [uid]);

  if (!uid || state?.key !== uid) return { status: "loading", conversations: [] };
  return { status: state.status, conversations: state.data };
}

/** Live conversation doc. `null` while loading or for a new chat that is not saved yet. */
export function useConversation(id: string | null | undefined): UseConversationResult {
  const uid = useFirebaseUser()?.uid ?? null;
  const key = uid && id ? `${uid}/${id}` : null;
  const [state, setState] = useState<Keyed<Conversation | null> | null>(null);

  useEffect(() => {
    if (!uid || !id || !key) return;
    return subscribeConversation(
      { uid, conversationId: id },
      (data) => setState({ key, status: "ready", data }),
      (error) => {
        console.error("[useConversation] listener failed", error);
        setState({ key, status: "error", data: null });
      },
    );
  }, [uid, id, key]);

  if (!key || state?.key !== key) return { status: "loading", conversation: null };
  return { status: state.status, conversation: state.data };
}
