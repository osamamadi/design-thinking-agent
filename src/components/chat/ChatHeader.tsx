"use client";

import { he } from "@/i18n/he";
import type { Project, Team } from "@/lib/types";
import { TopBar } from "@/components/shell/TopBar";
import type { BackActions } from "@/components/gamification/StageBackControl";
import { ProgressRing } from "@/components/gamification/ProgressRing";
import { StageJourneyBar } from "@/components/gamification/StageJourneyBar";
import { stageTone } from "@/components/gamification/stages";
import { StageStrip } from "./StageStrip";
import { TeamBadge } from "./TeamBadge";

export interface ChatHeaderProps {
  team: Team | null;
  project: Project | null;
  myUid: string | null;
  loading: boolean;
  actions?: BackActions;
  /** Inline end of the stage strip (the "our work" toggle). */
  stripEnd?: React.ReactNode;
  /** "Leave room" in the team panel (see TeamBadge). */
  onLeave?: () => Promise<string | null>;
  /** "Change room password" in the team panel (see TeamBadge). */
  onSetPassword?: (password: string) => Promise<string | null>;
}

/**
 * Phones: [menu][team][ring] / journey bar / stage strip.
 * md+: [team][journey bar][ring] / stage strip. Same data, the bar just moves rows.
 */
export function ChatHeader(props: ChatHeaderProps) {
  const { team, project, myUid, loading, actions, stripEnd, onLeave, onSetPassword } = props;
  const stage = project?.stage ?? "empathy";
  const journey = (
    <StageJourneyBar stage={stage} completed={project?.completedStages ?? []} loading={loading} />
  );
  return (
    <TopBar
      actions={
        <ProgressRing
          size="sm"
          value={project?.xp ?? 0}
          label={he.gamification.conversationProgress}
          color={stageTone[stage].cssFill}
        />
      }
      bottom={
        <>
          <div className="mx-auto w-full max-w-md px-2 pb-1 pt-2 md:hidden">{journey}</div>
          <StageStrip stage={stage} loading={loading} actions={actions} end={stripEnd} />
        </>
      }
    >
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex min-w-0 flex-1 md:max-w-[16rem] md:flex-none">
          <TeamBadge
            team={team}
            loading={loading && !team}
            myUid={myUid}
            onLeave={onLeave}
            onSetPassword={onSetPassword}
          />
        </div>
        <div className="hidden min-w-0 flex-1 md:block">
          <div className="mx-auto w-full max-w-md px-3">{journey}</div>
        </div>
      </div>
    </TopBar>
  );
}
