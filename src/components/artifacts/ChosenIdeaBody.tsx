import { CircleCheckBig } from "lucide-react";
import { he } from "@/i18n/he";
import type { ChosenIdeaArtifact, IdeaItem } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";

export interface ChosenIdeaBodyProps {
  chosen: ChosenIdeaArtifact;
  idea?: IdeaItem;
  number?: number;
}

/** The decision and, just as large, the reason in the team's words. */
export function ChosenIdeaBody({ chosen, idea, number }: ChosenIdeaBodyProps) {
  const why = chosen.justification.trim();
  return (
    <div className="flex flex-col gap-3 rounded-md border-2 border-stage-converge-ink/40 bg-stage-converge-soft px-4 py-3">
      {idea ? (
        <p className="flex items-start gap-2 text-base font-semibold leading-6 text-ink">
          <CircleCheckBig aria-hidden className="mt-0.5 size-5 shrink-0 text-stage-converge-ink" />
          <span className="min-w-0 flex-1">
            {number !== undefined && (
              <span className="me-1.5 text-sm tabular-nums text-stage-converge-ink">
                <span className="sr-only">{he.artifacts.ideaNumber(number)}: </span>
                <span aria-hidden>{number}</span>
              </span>
            )}
            <bdi dir={textDir(idea.text)} className="break-anywhere">
              {idea.text}
            </bdi>
          </span>
        </p>
      ) : (
        <p className="text-sm text-muted">{he.artifacts.chosenMissing}</p>
      )}
      {why && (
        <div className="flex flex-col gap-1 border-t border-stage-converge-ink/20 pt-2">
          <p className="text-xs font-medium text-stage-converge-ink">{he.artifacts.whyLabel}</p>
          <p
            dir={textDir(why)}
            className="whitespace-pre-wrap text-start text-sm leading-6 text-ink break-anywhere"
          >
            {why}
          </p>
        </div>
      )}
    </div>
  );
}
