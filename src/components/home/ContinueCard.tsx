import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { he } from "@/i18n/he";
import type { Conversation } from "@/lib/types";
import { buttonClasses } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { textDir } from "@/components/ui/bidi";
import { StageJourneyBar } from "@/components/gamification/StageJourneyBar";
import { stageTone } from "@/components/gamification/stages";
import { relativeDay } from "@/components/shell/dates";

export interface ContinueCardProps {
  conversation: Conversation | null;
  loading?: boolean;
}

/** The last conversation, with where it stands on the journey. Empty: an invitation to start. */
export function ContinueCard({ conversation, loading }: ContinueCardProps) {
  if (loading) {
    return (
      <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6" aria-hidden>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-9" />
        <Skeleton className="h-11 w-36" />
      </div>
    );
  }
  if (!conversation) {
    return (
      <div className="flex flex-col justify-center gap-2 rounded-xl border-2 border-dashed border-line p-6">
        <h2 className="text-xl font-semibold text-ink">{he.home.firstTitle}</h2>
        <p className="max-w-prose text-muted">{he.home.firstBody}</p>
      </div>
    );
  }
  const tone = stageTone[conversation.stage];
  const stage = he.stages[conversation.stage];
  return (
    <article className="relative flex flex-col gap-5 overflow-hidden rounded-xl border border-line bg-surface p-6 shadow-2">
      <span aria-hidden className={cx("absolute inset-y-0 start-0 w-1.5", tone.fill)} />
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted">{he.home.continueTitle}</h2>
        <p
          dir={textDir(conversation.title)}
          className="text-start text-2xl font-semibold leading-snug text-ink text-balance break-anywhere"
        >
          {conversation.title}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className={cx("rounded-xs px-2 py-0.5 font-medium", tone.soft, tone.ink)}>
            {he.home.stageNow}: {stage.label}
          </span>
          <span className="text-faint">
            {he.home.lastActive(relativeDay(conversation.updatedAt))}
          </span>
        </p>
      </div>
      <StageJourneyBar
        stage={conversation.stage}
        completed={conversation.completedStages}
        variant="full"
      />
      <div>
        <Link href={`/chat/${conversation.id}`} className={buttonClasses("primary", "lg")}>
          {he.home.continueCta}
          <ArrowLeft aria-hidden className="size-5 ltr:-scale-x-100" />
        </Link>
      </div>
    </article>
  );
}
