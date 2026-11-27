"use client";

import { StickyNote } from "lucide-react";
import { he } from "@/i18n/he";
import { STAGES, type StageId, type TeamMember } from "@/lib/types";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { StageChip, StageTicks } from "../StageTicks";

export interface ChatTopProps {
  teamName: string;
  members: TeamMember[];
  stage: StageId;
  loading?: boolean;
  workOpen: boolean;
  workUnread: boolean;
  onToggleWork: () => void;
}

/**
 * Two calm rows. 1: who we are (avatars + team name) and "our work". 2: where we are (stage chip
 * + six tiny notes). The progress ring and the big journey bar are gone: one stage signal.
 */
export function ChatTop(props: ChatTopProps) {
  const { teamName, members, stage, loading, workOpen, workUnread, onToggleWork } = props;
  const n = STAGES.indexOf(stage) + 1;
  return (
    <header className="shrink-0 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[46rem] items-center gap-3 px-4 pt-3">
        {loading ? (
          <Skeleton className="h-10 w-48" />
        ) : (
          <button
            type="button"
            aria-label={he.team.membersButton(teamName, members.length)}
            // TODO(developer): opens the members popover (TeamBadge: leave room, change password).
            className="-ms-2 flex min-h-12 min-w-0 items-center gap-3 rounded-md px-2 hover:bg-surface-2"
          >
            <span aria-hidden className="flex shrink-0 -space-x-2">
              {members.slice(0, 3).map((m) => (
                <Avatar
                  key={m.uid}
                  name={m.name}
                  seed={m.uid}
                  size="sm"
                  className="ring-2 ring-surface"
                />
              ))}
            </span>
            <span dir={textDir(teamName)} className="truncate text-lg font-bold text-ink">
              {teamName}
            </span>
          </button>
        )}
        <span className="ms-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-expanded={workOpen}
            aria-label={workUnread ? he.artifacts.openUnread : he.artifacts.open}
            onClick={onToggleWork}
            className={cx(
              "relative inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-semibold",
              workOpen
                ? "border-primary bg-primary-soft text-primary-ink"
                : "border-line bg-surface text-ink hover:bg-surface-2",
            )}
          >
            <StickyNote aria-hidden className="size-5" />
            <span className={cx("hidden min-[400px]:inline", workOpen && "md:hidden xl:inline")}>
              {he.artifacts.open}
            </span>
            {workUnread && (
              <span
                aria-hidden
                className="absolute -top-1 -end-1 size-3 rounded-full bg-stage-empathy ring-2 ring-surface"
              />
            )}
          </button>
          <ThemeToggle />
        </span>
      </div>
      <div
        role="group"
        aria-label={he.stage.stripLabel}
        className="mx-auto flex w-full max-w-[46rem] flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-3 pt-2"
      >
        {loading ? (
          <Skeleton className="h-9 w-40" />
        ) : (
          <>
            <StageChip stage={stage} />
            <span className="sr-only">{he.gamification.stepOf(n, STAGES.length)}</span>
            <StageTicks stage={stage} />
            <span aria-hidden className="text-sm text-muted">
              {he.gamification.stepOf(n, STAGES.length)}
            </span>
          </>
        )}
      </div>
    </header>
  );
}
