"use client";

import { useMemo, useState } from "react";
import type { ChatErrorCode, ChatMessage, UseChatResult, UseStageActionsResult } from "@/lib/types";
import { ChatView } from "@/components/chat/ChatView";
import { ME, MEMBERS, MESSAGES, mockProject, mockTeam } from "./mocks";

export interface ChatDemoProps {
  mode: "ready" | "loading" | "error" | "empty";
  answering: boolean;
  error: ChatErrorCode | null;
  longNames: boolean;
}

const noop = async () => {};

/** ChatView on fake hook results: sends append locally, nothing reaches the server. */
export function ChatDemo({ mode, answering, error, longNames }: ChatDemoProps) {
  const [sent, setSent] = useState<ChatMessage[]>([]);
  const team = useMemo(() => mockTeam(MEMBERS, longNames), [longNames]);
  const project = useMemo(() => mockProject(answering ? "u-yoav" : null), [answering]);

  const base = mode === "empty" ? [] : MESSAGES;
  const failed: ChatMessage[] = error
    ? [{ id: "m-f", role: "student", text: "ננסה שוב את הניסוח?", createdAt: 0, status: "failed" }]
    : [];
  const chat: UseChatResult = {
    status: mode === "loading" ? "loading" : mode === "error" ? "error" : "ready",
    messages: [...base, ...sent, ...failed],
    isStreaming: false,
    busy: answering,
    answeringForOther: answering,
    error,
    send: async (text, meta) => {
      console.info("[dev] send", meta);
      setSent((s) => [
        ...s,
        { id: `l${s.length}`, role: "student", text, createdAt: 0, status: "complete" },
      ]);
    },
    stop: () => {},
    retry: noop,
    newBadges: [],
    dismissNewBadges: () => {},
  };
  const stageActions: UseStageActionsResult = {
    pending: false,
    error: null,
    confirmTransition: async () => true,
    dismissTransition: async () => true,
    goBack: async () => true,
    clearError: () => {},
  };

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      <ChatView
        chat={chat}
        project={mode === "loading" ? null : project}
        team={mode === "loading" ? null : team}
        myUid={ME}
        headerLoading={mode === "loading"}
        stageActions={stageActions}
      />
    </div>
  );
}
