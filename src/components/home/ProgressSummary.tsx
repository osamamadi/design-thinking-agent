import { he } from "@/i18n/he";
import { BADGE_IDS, type Conversation, type LoadStatus, type UserProfile } from "@/lib/types";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { BadgeGrid } from "@/components/gamification/BadgeGrid";
import { ProgressRing } from "@/components/gamification/ProgressRing";

export interface ProgressSummaryProps {
  user: UserProfile | null;
  conversations: Conversation[];
  status: LoadStatus;
  onRetry?: () => void;
}

/**
 * Overall ring (average conversation XP, placeholder until Phase 2 scores reflection quality)
 * next to the badges. Copy makes clear that points come from reasoning, not message count.
 */
export function ProgressSummary({ user, conversations, status, onRetry }: ProgressSummaryProps) {
  const totalXp = conversations.reduce((s, c) => s + c.xp, 0);
  const overall = conversations.length ? totalXp / conversations.length : 0;
  const badges = user?.badges ?? {};
  const unlocked = BADGE_IDS.filter((b) => badges[b]).length;

  return (
    <section
      aria-labelledby="progress-title"
      className="rounded-xl border border-line bg-surface p-6"
    >
      <div className="mb-6 flex flex-col gap-1">
        <h2 id="progress-title" className="text-xl font-semibold text-ink">
          {he.home.progressTitle}
        </h2>
        <p className="text-sm text-muted">{he.home.progressNote}</p>
      </div>

      {status === "error" ? (
        <ErrorState compact title={he.home.loadError} onRetry={onRetry} />
      ) : (
        <div className="grid gap-8 md:grid-cols-[auto_1fr] md:items-center md:gap-10">
          <div className="flex items-center gap-5">
            <ProgressRing
              size="lg"
              loading={status === "loading"}
              value={overall}
              label={he.gamification.overallProgress}
              center={
                <span className="flex flex-col items-center">
                  <span className="text-3xl font-bold tabular-nums text-ink">{totalXp}</span>
                  <span className="text-xs text-muted">{he.home.thinkingPoints}</span>
                </span>
              }
            />
            {status === "loading" ? (
              <div className="flex flex-col gap-2" aria-hidden>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
              </div>
            ) : (
              <dl className="flex flex-col gap-2 text-sm">
                <div>
                  <dt className="sr-only">{he.shell.conversations}</dt>
                  <dd className="font-medium text-ink">
                    {he.home.conversationsCount(conversations.length)}
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">{he.gamification.badgesTitle}</dt>
                  <dd className="text-muted">{he.home.badgesCount(unlocked, BADGE_IDS.length)}</dd>
                </div>
              </dl>
            )}
          </div>
          <div className="md:border-s md:border-line md:ps-10">
            <h3 className="mb-4 text-sm font-medium text-muted">{he.gamification.badgesTitle}</h3>
            <BadgeGrid badges={badges} status={status} onRetry={onRetry} />
          </div>
        </div>
      )}
    </section>
  );
}
