"use client";

import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { end } from "@/i18n/end.he";
import { he } from "@/i18n/he";
import type { LoadStatus, Project, QuestionnaireDefinition, Team, UseQuestionnaireResult } from "@/lib/types";
import { ArtifactsBoard } from "@/components/artifacts/ArtifactsBoard";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { QuestionnaireCard } from "./QuestionnaireCard";
import { StagePath } from "./StagePath";

export interface EndViewProps {
  /** Team + project listeners together. */
  status: LoadStatus;
  team: Team | null;
  project: Project | null;
  /** The workshop is closed: no way back to the chat. */
  closed: boolean;
  questionnaire: { definition: QuestionnaireDefinition | null; state: UseQuestionnaireResult };
  onRetry?: () => void;
}

/**
 * The end of the workshop: the team, the path it took, the voluntary questionnaire, then a
 * read-only summary of everything it saved, in its own words.
 */
export function EndView({ status, team, project, closed, questionnaire, onRetry }: EndViewProps) {
  if (status === "loading") return <EndSkeleton />;
  if (status === "error" || !project)
    return <ErrorState title={end.loadError} body={he.common.loadErrorHint} onRetry={onRetry} />;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4">
        {!closed && (
          <Link
            href="/chat"
            className="-mb-2 -ms-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium text-muted hover:text-ink"
          >
            <ArrowRight aria-hidden className="size-4 ltr:-scale-x-100" />
            {end.backToChat}
          </Link>
        )}
        <h1 className="text-2xl font-bold leading-tight text-ink text-balance break-anywhere sm:text-3xl">
          {team?.name ? end.title(team.name) : end.titleNoName}
        </h1>
        {closed ? (
          <p className="flex items-start gap-2.5 rounded-md bg-surface-2 px-3 py-2.5 text-sm text-ink">
            <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
            {end.closedNote}
          </p>
        ) : (
          <p className="text-sm text-muted">{end.openNote}</p>
        )}
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted">{end.pathTitle}</h2>
          <StagePath history={project.stageHistory} current={project.stage} />
        </div>
      </header>

      <QuestionnaireCard definition={questionnaire.definition} state={questionnaire.state} />

      <section aria-labelledby="end-summary" className="flex flex-col gap-5 border-t border-line pt-7">
        <h2 id="end-summary" className="text-xl font-semibold text-ink">
          {end.summaryTitle}
        </h2>
        <ArtifactsBoard status="ready" artifacts={project.artifacts} audience="summary" wide />
      </section>
    </div>
  );
}

function EndSkeleton() {
  return (
    <LoadingRegion label={he.common.loading} className="flex flex-col gap-6">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-10 rounded-md" />
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-8 w-20" />
        ))}
      </div>
      <Skeleton className="h-48 rounded-lg" />
      <Skeleton className="h-24 rounded-md" />
    </LoadingRegion>
  );
}
