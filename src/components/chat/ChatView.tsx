"use client";

import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import { he } from "@/i18n/he";
import type { Conversation, UseChatResult, UseStageActionsResult } from "@/lib/types";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/shell/TopBar";
import { BadgeUnlock } from "@/components/gamification/BadgeUnlock";
import { ProgressRing } from "@/components/gamification/ProgressRing";
import { StageJourneyBar } from "@/components/gamification/StageJourneyBar";
import { stageTone } from "@/components/gamification/stages";
import { Composer } from "./Composer";
import { MessageList } from "./MessageList";
import { StageStrip } from "./StageStrip";
import { StageTransitionCard } from "./StageTransitionCard";

export interface ChatViewProps {
  chat: UseChatResult;
  conversation: Conversation | null;
  /** True for /chat/[id] when the conversation is missing after loading. */
  notFound?: boolean;
  onReload?: () => void;
  /** Stage requests (/api/stage). Without them the back control and transition card are hidden. */
  stageActions?: UseStageActionsResult;
}

/** Composition of the chat screen. All data comes in through props (from the hooks). */
export function ChatView({ chat, conversation, notFound, onReload, stageActions }: ChatViewProps) {
  const waiting = chat.isStreaming && !chat.messages.some((m) => m.status === "streaming");
  const stage = conversation?.stage ?? "empathy";
  const loading = chat.status === "loading";
  // Stage controls need a saved conversation (the server owns every stage field).
  const actions = conversation && !notFound ? stageActions : undefined;

  return (
    <section aria-label={he.chat.regionLabel} className="flex h-full min-h-0 flex-col">
      <TopBar
        actions={
          <ProgressRing
            size="sm"
            value={conversation?.xp ?? 0}
            label={he.gamification.conversationProgress}
            color={stageTone[stage].cssFill}
          />
        }
        bottom={
          <StageStrip
            stage={stage}
            loading={loading}
            actions={actions}
            persona={conversation?.artifacts.persona}
          />
        }
      >
        <div className="mx-auto w-full max-w-md px-1 sm:px-3">
          <StageJourneyBar
            stage={stage}
            completed={conversation?.completedStages ?? []}
            loading={loading}
          />
        </div>
      </TopBar>

      {chat.status === "loading" ? (
        <ChatSkeleton />
      ) : chat.status === "error" ? (
        <div className="flex-1 px-4">
          <ErrorState title={he.chat.loadError} body={he.common.loadErrorHint} onRetry={onReload} />
        </div>
      ) : notFound ? (
        <div className="flex-1 px-4">
          <EmptyState
            title={he.chat.notFoundTitle}
            body={he.chat.notFoundBody}
            action={
              <Link href="/" className={buttonClasses("secondary")}>
                {he.common.backHome}
              </Link>
            }
          />
        </div>
      ) : (
        <MessageList
          messages={chat.messages}
          waiting={waiting}
          error={chat.error}
          onRetry={() => void chat.retry()}
          empty={<ChatEmpty />}
        />
      )}

      {actions && (
        <StageTransitionCard
          transition={conversation?.pendingTransition ?? null}
          actions={actions}
        />
      )}
      <Composer
        onSend={(t) => void chat.send(t)}
        onStop={chat.stop}
        isStreaming={chat.isStreaming}
        disabled={chat.status !== "ready" || notFound}
        autoFocus
      />
      <BadgeUnlock badges={chat.newBadges} onDismiss={chat.dismissNewBadges} />
    </section>
  );
}

function ChatEmpty() {
  return (
    <EmptyState
      className="pt-16"
      art={
        <span className="grid size-16 rotate-[-4deg] place-items-center rounded-md bg-note text-on-note shadow-note">
          <MessageCircleQuestion className="size-8" strokeWidth={2} />
        </span>
      }
      title={he.chat.emptyTitle}
      body={he.chat.emptyBody}
    />
  );
}

function ChatSkeleton() {
  return (
    <LoadingRegion
      label={he.common.loading}
      className="mx-auto flex w-full max-w-measure flex-1 flex-col gap-6 px-4 pt-6 sm:px-6"
    >
      <div className="flex gap-3">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-20 flex-1 rounded-lg" />
      </div>
      <Skeleton className="h-12 w-2/3 self-end rounded-lg" />
      <div className="flex gap-3">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-28 flex-1 rounded-lg" />
      </div>
    </LoadingRegion>
  );
}
