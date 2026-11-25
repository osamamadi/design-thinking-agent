"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { he } from "@/i18n/he";
import type { LoadStatus, Project, Team } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { textDir } from "@/components/ui/bidi";
import { StageJourneyBar } from "@/components/gamification/StageJourneyBar";
import { stageTone } from "@/components/gamification/stages";
import { relativeDay } from "@/components/shell/dates";

export interface TeamProjectCardProps {
  team: Team | null;
  project: Project | null;
  status: LoadStatus;
  myUid: string | null;
  onRetry?: () => void;
}

/** The team, who is in it, where its one project stands, and the way back into the chat. */
export function TeamProjectCard({ team, project, status, myUid, onRetry }: TeamProjectCardProps) {
  if (status === "loading") {
    return (
      <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6" aria-hidden>
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-9" />
        <Skeleton className="h-12 w-44 rounded-md" />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="rounded-xl border border-line bg-surface p-6">
        <ErrorState compact title={he.home.teamError} onRetry={onRetry} />
      </div>
    );
  }
  if (!team || !project) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-dashed border-line p-6">
        <h2 className="text-xl font-semibold text-ink">{he.home.noTeamTitle}</h2>
        <p className="max-w-prose text-muted">{he.home.noTeamBody}</p>
        <Link href="/team" className={buttonClasses("secondary")}>
          {he.home.noTeamCta}
        </Link>
      </div>
    );
  }

  const tone = stageTone[project.stage];
  return (
    <article className="relative flex flex-col gap-5 overflow-hidden rounded-xl border border-line bg-surface p-6 shadow-2">
      <span aria-hidden className={cx("absolute inset-y-0 start-0 w-1.5", tone.fill)} />
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-medium text-muted">{he.home.teamLabel}</h2>
          <p
            dir={textDir(team.name)}
            className="text-start text-2xl font-semibold leading-snug text-ink text-balance break-anywhere"
          >
            {team.name}
          </p>
        </div>
        <ul aria-label={he.team.membersTitle} className="flex flex-wrap gap-2">
          {team.members.map((m) => (
            <li
              key={m.uid}
              className="flex min-w-0 items-center gap-2 rounded-full bg-surface-2 py-1 pe-3 ps-1"
            >
              <Avatar name={m.name} src={m.photoURL} seed={m.uid} size="xs" />
              <bdi className="truncate text-sm text-ink">{m.name}</bdi>
              {m.uid === myUid && <span className="text-xs text-faint">({he.team.me})</span>}
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className={cx("rounded-xs px-2 py-0.5 font-medium", tone.soft, tone.ink)}>
            {he.home.stageNow}: {he.stages[project.stage].label}
          </span>
          <span className="text-faint">{he.home.lastActive(relativeDay(project.updatedAt))}</span>
        </p>
      </div>
      <StageJourneyBar stage={project.stage} completed={project.completedStages} variant="full" />
      <div>
        <Link href="/chat" className={buttonClasses("primary", "lg")}>
          {he.home.continueCta}
          <ArrowLeft aria-hidden className="size-5 ltr:-scale-x-100" />
        </Link>
      </div>
    </article>
  );
}
