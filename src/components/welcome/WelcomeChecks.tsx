import { Check, CircleDashed } from "lucide-react";
import { welcome } from "@/i18n/welcome.he";
import type { WelcomeSummary } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { progressText } from "./text";

/** Saved-work chips: done = green tint with a check, not done = dashed neutral outline. */
export function WelcomeChecks({ checks }: { checks: WelcomeSummary["checks"] }) {
  return (
    <ul aria-label={welcome.checksLabel} className="flex flex-wrap gap-2">
      {checks.map((c) => (
        <li
          key={c.key}
          className={cx(
            "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm",
            c.done
              ? "border-transparent bg-stage-converge-soft font-medium text-stage-converge-ink"
              : "border-dashed border-line text-muted",
          )}
        >
          {c.done ? (
            <Check aria-hidden strokeWidth={3} className="size-3.5" />
          ) : (
            <CircleDashed aria-hidden className="size-3.5" />
          )}
          <span>{welcome.checks[c.key]}</span>
          {c.progress && (
            <bdi dir="ltr" className="tabular-nums">
              {progressText(c.progress)}
            </bdi>
          )}
          <span className="sr-only">, {c.done ? welcome.done : welcome.notDone}</span>
        </li>
      ))}
    </ul>
  );
}
