import { BadgeCheck, CircleDashed } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";

/**
 * "Based on real data" vs "not based on real data". `based` must come from
 * `project.brief?.qualifies === true` (no brief = not based). The "not" form is a dashed, quiet
 * tag: a fact for the reader, not a scolding. Text always says which.
 */
export function RealDataLabel({ based, className }: { based: boolean; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex max-w-full items-center gap-1.5 rounded-xs px-2 py-0.5 text-xs font-medium",
        based
          ? "bg-stage-converge-soft text-stage-converge-ink"
          : "border border-dashed border-line text-muted",
        className,
      )}
    >
      {based ? (
        <BadgeCheck aria-hidden className="size-3.5 shrink-0" />
      ) : (
        <CircleDashed aria-hidden className="size-3.5 shrink-0" />
      )}
      <span className="min-w-0">
        {based ? he.brief.basedOnRealData : he.brief.notBasedOnRealData}
      </span>
    </span>
  );
}
