"use client";

import { useChat, useConversation, useStageActions } from "@/lib/hooks";
import { ChatView } from "@/components/chat/ChatView";

export function ChatScreen({ id }: { id: string }) {
  const chat = useChat(id);
  const stageActions = useStageActions(id);
  const { status, conversation } = useConversation(id);
  // Not found = loaded, no conversation and no messages (a new id typed by hand).
  const notFound =
    status === "ready" && chat.status === "ready" && !conversation && chat.messages.length === 0;
  return (
    <ChatView
      chat={chat}
      conversation={conversation}
      notFound={notFound}
      onReload={() => window.location.reload()}
      stageActions={stageActions}
    />
  );
}
