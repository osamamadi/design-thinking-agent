"use client";

import { useChat, useProject, useStageActions } from "@/lib/hooks";
import { ChatView } from "@/components/chat/ChatView";

export function ChatScreen({ id }: { id: string }) {
  const chat = useChat(id);
  const stageActions = useStageActions(id);
  const { status, project: conversation } = useProject(id);
  // Not found = loaded, no project and no messages (an id typed by hand).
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
