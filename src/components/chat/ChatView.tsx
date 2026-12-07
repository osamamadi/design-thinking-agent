"use client";

import { useCallback, useId, useState } from "react";
import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import { he } from "@/i18n/he";
import type {
  Project,
  Team,
  UseChatResult,
  UseStageActionsResult,
  UseWireframeActionsResult,
} from "@/lib/types";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { BadgeUnlock } from "@/components/gamification/BadgeUnlock";
import { firstName } from "@/components/team/MemberStack";
import { SetPasswordBanner } from "@/components/team/SetPasswordBanner";
import { UpdateAnnouncer } from "@/components/artifacts/UpdateAnnouncer";
import { WorkSheet, WorkSidePanel, type PanelBriefProps } from "@/components/artifacts/WorkPanel";
import { WorkToggle } from "@/components/artifacts/WorkToggle";
import { useWorkPanel } from "@/components/artifacts/useWorkPanel";
import { WireframeEditDialog } from "@/components/artifacts/WireframeEditDialog";
import { latestWireframe } from "@/components/artifacts/logic";
import { ChatHeader } from "./ChatHeader";
import { Composer } from "./Composer";
import { FinishLink } from "./FinishLink";
import { MessageList } from "./MessageList";
import { StageTransitionCard } from "./StageTransitionCard";

export interface ChatViewProps {
  chat: UseChatResult;
  project: Project | null;
  team: Team | null;
  /** The signed-in student (own messages vs teammates'). */
  myUid: string | null;
  /** Team or project still loading (header skeletons). */
  headerLoading?: boolean;
  /** The project is missing or unreadable after loading. */
  notFound?: boolean;
  onReload?: () => void;
  /** Stage requests (/api/stage). Without them the back control and transition card are hidden. */
  stageActions?: UseStageActionsResult;
  /** The project listener failed (the work panel shows its error state). */
  projectError?: boolean;
  /** "Leave room" in the header's team panel: null = out, or the Hebrew error. */
  onLeave?: () => Promise<string | null>;
  /** "Change room password" (team panel + the "set a password" banner): null = saved. */
  onSetPassword?: (password: string) => Promise<string | null>;
  /** The brief section at the top of the work panel (from useBrief + the project pointer). */
  brief?: PanelBriefProps;
  /** Saving the team's wireframe edits. Without it the sketch is read-only. */
  wireframeActions?: UseWireframeActionsResult;
}

/**
 * Composition of the team's project chat. All data comes in through props (from the hooks).
 * The chat stays list-free: everything the team saved lives in the "our work" panel beside it
 * (md+) or in a bottom sheet (phones).
 */
export function ChatView(props: ChatViewProps) {
  const { chat, project, team, myUid, headerLoading, notFound, onReload, stageActions } = props;
  const ownWaiting = chat.isStreaming && !chat.messages.some((m) => m.status === "streaming");
  const loading = chat.status === "loading";
  // Stage controls need a saved project (the server owns every stage field). Any member may use them.
  const actions = project && !notFound ? stageActions : undefined;

  const ids = { side: useId(), sheet: useId(), toggle: useId() };
  const work = useWorkPanel(project?.artifacts);
  const showWork = !notFound;
  const board = {
    status: props.projectError
      ? ("error" as const)
      : headerLoading || !project
        ? ("loading" as const)
        : ("ready" as const),
    artifacts: project?.artifacts,
    updated: work.updated,
    onRetry: onReload,
  };
  const [editing, setEditing] = useState(false);
  const latest = latestWireframe(project?.artifacts.wireframes?.items);
  const canEdit = !!props.wireframeActions && !!latest && !notFound;
  // From the phone sheet (a modal of its own) the editor takes over: close the sheet first.
  const openEditor = () => {
    work.closeSheet();
    setEditing(true);
  };
  const closeEditor = useCallback(() => setEditing(false), []);
  const boardWithEdit = { ...board, onEditWireframe: canEdit ? openEditor : undefined };
  const collapse = () => {
    work.collapse();
    window.requestAnimationFrame(() => document.getElementById(ids.toggle)?.focus());
  };

  return (
    <div className="flex h-full min-h-0">
      <section
        aria-label={he.chat.regionLabel}
        className="flex h-full min-h-0 min-w-0 flex-1 flex-col"
      >
        <ChatHeader
          team={team}
          project={project}
          myUid={myUid}
          loading={loading || !!headerLoading}
          actions={actions}
          onLeave={props.onLeave}
          onSetPassword={props.onSetPassword}
          stripEnd={
            <>
              {project?.stage === "test" && !notFound && <FinishLink />}
              {showWork && (
                <WorkToggle id={ids.toggle} panel={work} sideId={ids.side} sheetId={ids.sheet} />
              )}
            </>
          }
        />
        {team && props.onSetPassword && (
          <SetPasswordBanner passwordSet={team.passwordSet} onSave={props.onSetPassword} />
        )}

        {loading ? (
          <ChatSkeleton />
        ) : chat.status === "error" ? (
          <div className="flex-1 px-4">
            <ErrorState
              title={he.chat.loadError}
              body={he.common.loadErrorHint}
              onRetry={onReload}
            />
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
            waiting={ownWaiting || chat.answeringForOther}
            error={chat.error}
            onRetry={() => void chat.retry()}
            empty={<ChatEmpty />}
            myUid={myUid}
            members={team?.members}
          />
        )}

        {actions && (
          <StageTransitionCard transition={project?.pendingTransition ?? null} actions={actions} />
        )}
        <Composer
          onSend={(t, meta) => void chat.send(t, meta)}
          onStop={chat.stop}
          isStreaming={chat.isStreaming}
          disabled={chat.status !== "ready" || notFound || chat.busy}
          note={chat.answeringForOther ? answeringNote(project, team) : null}
          autoFocus
        />
        <BadgeUnlock badges={chat.newBadges} onDismiss={chat.dismissNewBadges} />
      </section>
      {showWork && (
        <>
          <WorkSidePanel
            id={ids.side}
            open={work.wide && work.sideOpen}
            onCollapse={collapse}
            board={boardWithEdit}
            brief={props.brief}
          />
          <WorkSheet
            id={ids.sheet}
            open={work.sheetOpen}
            onClose={work.closeSheet}
            board={boardWithEdit}
            brief={props.brief}
          />
          <UpdateAnnouncer updated={work.updated} />
          {canEdit && latest && props.wireframeActions && (
            <WireframeEditDialog
              open={editing}
              onClose={closeEditor}
              latest={latest}
              actions={props.wireframeActions}
            />
          )}
        </>
      )}
    </div>
  );
}

/** "The companion is answering Dana's message" when the lock names a known member. */
function answeringNote(project: Project | null, team: Team | null): string {
  const uid = project?.replyInProgress?.authorUid;
  const member = uid ? team?.members.find((m) => m.uid === uid) : undefined;
  return member ? he.chat.answeringFor(firstName(member.name)) : he.chat.answeringOther;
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
