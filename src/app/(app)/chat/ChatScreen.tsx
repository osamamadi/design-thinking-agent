"use client";

import Link from "next/link";
import { he } from "@/i18n/he";
import {
  useAuth,
  useChat,
  useFlowActions,
  useMyTeam,
  useProject,
  useStageActions,
  useWireframeActions,
} from "@/lib/hooks";
import { useWelcomeBack } from "@/lib/hooks/welcome";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { TopBar } from "@/components/shell/TopBar";
import { ChatView } from "@/components/chat/ChatView";
import { leaveErrorText, passwordSaveText } from "@/components/team/team-errors";
import { WelcomeBackCard } from "@/components/welcome/WelcomeBackCard";
import { WelcomeTriggerProvider } from "@/components/welcome/WelcomeTrigger";

/** /chat: the shared project chat of the student's team in the active workshop. */
export function ChatScreen() {
  const { user } = useAuth();
  const { status: teamStatus, team } = useMyTeam();
  const projectId = team?.projectId ?? "";
  const chat = useChat(projectId);
  const stageActions = useStageActions(projectId);
  const { status: projectStatus, project } = useProject(team?.projectId);
  // DISABLED (docs/DISABLED-FEATURES.md): the project brief (useBrief + the `brief` prop of ChatView).
  const wireframeActions = useWireframeActions(team?.projectId);
  const { leaveTeam, setRoomPassword } = useFlowActions();
  // Welcome back: built from the saved project only, no model call (src/lib/hooks/welcome.ts).
  const welcomeBack = useWelcomeBack(team?.projectId);
  const reload = () => window.location.reload();
  // Out of the room: the team listener empties and the flow gate sends the student to /team.
  // "not_in_team" means they already are out (another tab, or an admin removed them).
  const leave = async () => leaveErrorText(await leaveTeam());
  // The new `passwordSet` arrives through the team listener, not this answer.
  const setPassword = async (password: string) => passwordSaveText(await setRoomPassword(password));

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
    <WelcomeTriggerProvider
      value={{ reopen: welcomeBack.reopen, ready: welcomeBack.summary !== null }}
    >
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
        onLeave={leave}
        onSetPassword={setPassword}
        wireframeActions={wireframeActions}
      />
      <WelcomeBackCard
        open={welcomeBack.open}
        onClose={welcomeBack.close}
        summary={welcomeBack.summary}
        since={welcomeBack.since}
      />
    </WelcomeTriggerProvider>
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
