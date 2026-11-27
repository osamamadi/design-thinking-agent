"use client";

import { StickyNote } from "lucide-react";
import { he } from "@/i18n/he";
import { STAGES, type StageId, type TeamMember } from "@/lib/types";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { StageJourney } from "./StageJourney";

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
 * Two calm rows. 1: who we are (avatars + team name) and "our work". 2: where we are in the
 * journey: all six stages by their Hebrew name, the current one highlighted (StageJourney).
 */
export function ChatTop(props: ChatTopProps) {
  const { teamName, members, stage, loading, workOpen, workUnread, onToggleWork } = props;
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
            {/* Side by side, never overlapping: every initial stays fully readable. */}
            <span aria-hidden className="flex shrink-0 items-center gap-1">
              {members.slice(0, 3).map((m) => (
                <Avatar key={m.uid} name={m.name} seed={m.uid} size="sm" />
              ))}
              {members.length > 3 && (
                <span className="grid size-8 place-items-center rounded-full border border-line text-xs font-semibold text-muted">
                  +{members.length - 3}
                </span>
              )}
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
      {/* A bit wider than the conversation on laptops, so all six stages fit without scrolling. */}
      <div className="mx-auto w-full max-w-[46rem] pb-2.5 pt-2 lg:max-w-[54rem]">
        {loading ? (
          // Clipped like the real strip, so the skeleton never widens the page.
          <span className="flex gap-2 overflow-hidden px-4">
            {STAGES.map((s) => (
              <Skeleton key={s} className="h-10 w-20 shrink-0 rounded-md" />
            ))}
          </span>
        ) : (
          <StageJourney stage={stage} />
        )}
      </div>
    </header>
  );
}
