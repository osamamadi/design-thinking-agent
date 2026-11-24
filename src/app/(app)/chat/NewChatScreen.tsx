"use client";

import { useEffect, useState } from "react";
import { useChat, useConversation, useStageActions } from "@/lib/hooks";
import { ChatView } from "@/components/chat/ChatView";

// TODO(developer): swap for a Firestore auto-id if preferred (contract: id generated on the client).
const newConversationId = () => `c-${crypto.randomUUID()}`;

/** /chat: a fresh conversation. Once it exists (first message saved) the URL becomes /chat/[id]
 *  via history.replaceState, so the streaming state is not remounted. */
export function NewChatScreen() {
  const [id] = useState(newConversationId);
  const chat = useChat(id);
  const stageActions = useStageActions(id);
  const { conversation } = useConversation(id);

  useEffect(() => {
    if (conversation && window.location.pathname === "/chat") {
      window.history.replaceState(null, "", `/chat/${id}`);
    }
  }, [conversation, id]);

  return (
    <ChatView
      chat={chat}
      conversation={conversation}
      onReload={() => window.location.reload()}
      stageActions={stageActions}
    />
  );
}
