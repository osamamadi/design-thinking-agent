import { Lock } from "lucide-react";
import { he } from "@/i18n/he";
import { BADGE_IDS, type BadgeId, type LoadStatus, type UserProfile } from "@/lib/types";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { badgeMeta } from "./badges";

export interface BadgeGridProps {
  badges: UserProfile["badges"];
  status?: LoadStatus;
  onRetry?: () => void;
  className?: string;
}

const dateFmt = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short" });

/** Badges as round stickers. Locked ones stay visible (dashed outline) so the path ahead is clear. */
export function BadgeGrid({ badges, status = "ready", onRetry, className }: BadgeGridProps) {
  if (status === "loading") {
    return (
      <LoadingRegion label={he.common.loading} className={cx("grid grid-cols-4 gap-3", className)}>
        {BADGE_IDS.map((b) => (
          <div key={b} className="flex flex-col items-center gap-2">
            <Skeleton className="size-14 rounded-full" />
            <Skeleton className="h-3 w-14" />
          </div>
        ))}
      </LoadingRegion>
    );
  }
  if (status === "error")
    return <ErrorState compact title={he.gamification.badgesError} onRetry={onRetry} />;

  const unlockedCount = BADGE_IDS.filter((b) => badges[b]).length;
  return (
    <div className={className}>
      {unlockedCount === 0 && (
        <p className="mb-3 text-sm text-muted">{he.gamification.badgesEmpty}</p>
      )}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 min-[420px]:grid-cols-4">
        {BADGE_IDS.map((id) => (
          <BadgeItem key={id} id={id} unlockedAt={badges[id]?.unlockedAt} />
        ))}
      </ul>
    </div>
  );
}

export function BadgeSticker({
  id,
  locked,
  size = "md",
}: {
  id: BadgeId;
  locked: boolean;
  size?: "md" | "lg";
}) {
  const meta = badgeMeta[id];
  const Icon = meta.icon;
  return (
    <span
      aria-hidden
      className={cx(
        "relative grid place-items-center rounded-full",
        size === "lg" ? "size-20 [&>svg]:size-9" : "size-14 [&>svg]:size-6",
        locked
          ? "border-2 border-dashed border-line bg-surface-2 text-faint"
          : cx(meta.fill, meta.ink, "shadow-note"),
      )}
    >
      <Icon strokeWidth={2.2} />
      {locked && (
        <span className="absolute -bottom-0.5 -end-0.5 grid size-6 place-items-center rounded-full border border-line bg-surface text-muted">
          <Lock className="size-3" />
        </span>
      )}
    </span>
  );
}

function BadgeItem({ id, unlockedAt }: { id: BadgeId; unlockedAt?: number }) {
  const t = he.badges[id];
  const locked = unlockedAt === undefined;
  return (
    <li className="flex flex-col items-center gap-2 text-center">
      <BadgeSticker id={id} locked={locked} />
      <div className="flex flex-col gap-0.5">
        <span className={cx("text-sm font-semibold", locked ? "text-muted" : "text-ink")}>
          {t.name}
        </span>
        <span className="text-xs text-faint">
          <span className="sr-only">
            {locked ? he.gamification.locked : he.gamification.unlocked}.{" "}
          </span>
          {locked ? t.description : he.gamification.unlockedOn(dateFmt.format(unlockedAt))}
        </span>
      </div>
    </li>
  );
}
