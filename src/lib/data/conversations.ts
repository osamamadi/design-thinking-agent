// Conversation repository (server writer side). Works against any DocStore.
import type { Conversation } from "@/lib/types";
import { makeTitle } from "@/lib/title";
import { toConversation } from "./convert";
import { paths, type ConversationRef } from "./paths";
import type { DocStore } from "./store";

export interface ConversationRepository {
  get(ref: ConversationRef): Promise<Conversation | null>;
  /** Creates the conversation on the first message (title from that message, no LLM). */
  ensure(
    ref: ConversationRef,
    input: { firstMessageText: string; now: number },
  ): Promise<{ conversation: Conversation; created: boolean }>;
}

export function newConversationDoc(firstMessageText: string, now: number) {
  return {
    title: makeTitle(firstMessageText),
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    stage: "empathy",
    completedStages: [],
    xp: 0,
  };
}

export function createConversationRepository(store: DocStore): ConversationRepository {
  return {
    async get(ref) {
      const data = await store.get(paths.conversation(ref));
      return data ? toConversation(ref.conversationId, data) : null;
    },
    async ensure(ref, input) {
      const path = paths.conversation(ref);
      const doc = newConversationDoc(input.firstMessageText, input.now);
      if (await store.create(path, doc)) {
        return { conversation: toConversation(ref.conversationId, doc), created: true };
      }
      const existing = await store.get(path);
      if (!existing) throw new Error("Conversation vanished after create conflict");
      return { conversation: toConversation(ref.conversationId, existing), created: false };
    },
  };
}
