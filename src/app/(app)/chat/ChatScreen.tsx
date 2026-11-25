"use client";

import Link from "next/link";
import { he } from "@/i18n/he";
import { useAuth, useChat, useMyTeam, useProject, useStageActions } from "@/lib/hooks";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { TopBar } from "@/components/shell/TopBar";
import { ChatView } from "@/components/chat/ChatView";

/** /chat: the shared project chat of the student's team in the active workshop. */
export function ChatScreen() {
  const { user } = useAuth();
  const { status: teamStatus, team } = useMyTeam();
  const projectId = team?.projectId ?? "";
  const chat = useChat(projectId);
  const stageActions = useStageActions(projectId);
  const { status: projectStatus, project } = useProject(team?.projectId);
  const reload = () => window.location.reload();

  if (user && user.role !== "student") {
    return (
      <Message
        title={he.chat.adminTitle}
        body={he.chat.adminBody}
        href="/admin"
        cta={he.home.adminCta}
      />
    );
  }
  if (teamStatus === "error") {
    return (
      <div className="flex h-full flex-col">
        <TopBar />
        <ErrorState title={he.chat.loadError} body={he.common.loadErrorHint} onRetry={reload} />
      </div>
    );
  }
  // A student without a team is sent to /team by the gate; this covers the moment in between.
  if (teamStatus === "ready" && !team) {
    return (
      <Message
        title={he.chat.noTeamTitle}
        body={he.chat.noTeamBody}
        href="/team"
        cta={he.home.noTeamCta}
      />
    );
  }

  return (
    <ChatView
      chat={chat}
      project={project}
      team={team}
      myUid={user?.uid ?? null}
      headerLoading={teamStatus === "loading" || projectStatus === "loading"}
      notFound={projectStatus === "ready" && !project}
      projectError={projectStatus === "error"}
      onReload={reload}
      stageActions={stageActions}
    />
  );
}

function Message({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <EmptyState
        title={title}
        body={body}
        action={
          <Link href={href} className={buttonClasses("secondary")}>
            {cta}
          </Link>
        }
      />
    </div>
  );
}
