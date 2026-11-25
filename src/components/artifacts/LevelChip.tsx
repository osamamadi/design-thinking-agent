import { he } from "@/i18n/he";
import type { Level } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { levelRank } from "./logic";

/**
 * A level as a word plus a three-bar meter (one, two or three bars filled), so it reads
 * without colour. The tint only repeats what the bars already say.
 */
export function LevelChip({ level }: { level: Level }) {
  const rank = levelRank(level);
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-xs px-1.5 py-0.5 text-xs font-medium",
        rank === 3
          ? "bg-stage-converge-soft text-stage-converge-ink"
          : rank === 2
            ? "bg-surface-2 text-ink"
            : "bg-surface-2 text-muted",
      )}
    >
      <span aria-hidden className="flex h-3 items-end gap-px">
        {[1, 2, 3].map((b) => (
          <span
            key={b}
            className={cx(
              "w-[3px] rounded-[1px]",
              b === 1 ? "h-1.5" : b === 2 ? "h-2.5" : "h-3",
              b <= rank ? "bg-current" : "bg-current opacity-25",
            )}
          />
        ))}
      </span>
      {he.artifacts.levels[level]}
    </span>
  );
}
