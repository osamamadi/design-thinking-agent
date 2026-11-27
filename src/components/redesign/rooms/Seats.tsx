import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";

const MAX = 4;

/**
 * Four seats as push pins: a pin = someone is in, an empty ring = a free seat. "3/4" beside it.
 * Decorative (the row's accessible name already says the count).
 */
export function Seats({ n, quiet }: { n: number; quiet: boolean }) {
  return (
    <span aria-hidden className="flex shrink-0 flex-col items-center gap-1.5">
      <span className="flex gap-1.5">
        {Array.from({ length: MAX }, (_, i) =>
          i < n ? (
            <span key={i} className={cx("rd-pin size-3.5", quiet && "opacity-45 grayscale")} />
          ) : (
            <span key={i} className="size-3.5 rounded-full border-2 border-dashed border-line" />
          ),
        )}
      </span>
      <bdi
        dir="ltr"
        className={cx("text-sm font-semibold tabular-nums", quiet ? "text-muted" : "text-ink")}
      >
        {he.team.seats(n)}
      </bdi>
    </span>
  );
}
