"use client";

import Link from "next/link";
import { CircleQuestionMark } from "lucide-react";
import { he } from "@/i18n/he";
import { tutorial } from "@/i18n/tutorial.he";
import type { Project, Team } from "@/lib/types";
import { TopBar } from "@/components/shell/TopBar";
import { Tooltip } from "@/components/ui/Tooltip";
import type { BackActions } from "@/components/gamification/StageBackControl";
import { ProgressRing } from "@/components/gamification/ProgressRing";
import { StageJourneyBar } from "@/components/gamification/StageJourneyBar";
import { stageTone } from "@/components/gamification/stages";
import { WelcomeTriggerButton } from "@/components/welcome/WelcomeTrigger";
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
        <>
          <WelcomeTriggerButton />
          <HowItWorksLink />
          <ProgressRing
            size="sm"
            value={project?.xp ?? 0}
            label={he.gamification.conversationProgress}
            color={stageTone[stage].cssFill}
          />
        </>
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

/** Icon link back to the tutorial (replay), 44px target, a tooltip on hover and focus. */
function HowItWorksLink() {
  return (
    <Tooltip content={tutorial.linkHint}>
      {(trigger) => (
        <Link
          href="/how-it-works"
          aria-label={tutorial.link}
          {...trigger}
          className="inline-grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-ink"
        >
          <CircleQuestionMark aria-hidden className="size-5" />
        </Link>
      )}
    </Tooltip>
  );
}
