import { he } from "@/i18n/he";
import type { Artifacts, StageId } from "@/lib/types";
import { stageTone } from "@/components/gamification/stages";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { RdEmpty, RdError } from "../States";
import { IdeaWall, RatingList } from "./WorkIdeas";

/** A section of the wall: the dot of the stage that made it + a title, then its content. */
function Part({
  stage,
  title,
  children,
}: {
  stage: StageId;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 text-lg font-bold text-ink">
        <span aria-hidden className={cx("size-3 shrink-0 rounded-full", stageTone[stage].fill)} />
        {title}
      </h3>
      {children}
    </section>
  );
}

export interface WorkBoardProps {
  status: "loading" | "ready" | "error";
  artifacts: Artifacts;
  onRetry?: () => void;
}

/**
 * "Our work": what the team saved. The latest decision (the chosen idea) sits on top, then the
 * story in the order it was made: persona pinned on a pink card, the How-Might-We as the loudest
 * text, the idea wall, the ratings.
 */
export function WorkBoard({ status, artifacts: a, onRetry }: WorkBoardProps) {
  const s = he.artifacts.sections;
  if (status === "loading")
    return (
      <LoadingRegion label={he.common.loading} className="flex flex-col gap-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-28 rounded-md" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-20 rounded-md" />
      </LoadingRegion>
    );
  if (status === "error") return <RdError title={he.artifacts.loadError} onRetry={onRetry} />;
  if (!a.persona && !a.problem && !a.ideas)
    return <RdEmpty title={he.artifacts.emptyTitle} body={he.artifacts.emptyBody} />;

  const chosen = a.chosenIdea && a.ideas?.items.find((i) => i.id === a.chosenIdea?.ideaId);
  const team = a.ideas?.items.filter((i) => i.author === "team").length ?? 0;

  return (
    <div className="flex flex-col gap-9">
      <p className="text-sm text-muted">{he.artifacts.readOnlyHint}</p>

      {chosen && a.chosenIdea && (
        <Part stage="ideate-convergent" title={s.chosenIdea}>
          <div className="rounded-md border-2 border-stage-converge bg-stage-converge-soft p-4">
            <p
              dir={textDir(chosen.text)}
              className="text-start text-lg font-bold text-ink break-anywhere"
            >
              {chosen.text}
            </p>
            <p className="mt-3 text-sm font-semibold text-stage-converge-ink">
              {he.artifacts.whyLabel}
            </p>
            <p
              dir={textDir(a.chosenIdea.justification)}
              className="text-start text-ink break-anywhere"
            >
              {a.chosenIdea.justification}
            </p>
          </div>
        </Part>
      )}

      {a.persona && (
        <Part stage="empathy" title={s.persona}>
          <div className="rd-tilt-c relative rounded-[5px] bg-stage-empathy-soft px-4 pb-4 pt-5 shadow-note">
            <span aria-hidden className="rd-pin absolute -top-1.5 start-0 end-0 mx-auto size-3.5" />
            <p
              dir={textDir(a.persona.content)}
              className="whitespace-pre-wrap text-start text-ink break-anywhere"
            >
              {a.persona.content}
            </p>
          </div>
        </Part>
      )}

      {a.problem && (
        <Part stage="define" title={s.problem}>
          <div className="flex flex-col gap-3 rounded-md bg-stage-define-soft p-4">
            <span className="text-sm font-semibold text-stage-define-ink">
              {he.artifacts.hmwLabel}
            </span>
            <p
              dir={textDir(a.problem.hmw)}
              className="text-start text-xl font-bold leading-snug text-ink break-anywhere"
            >
              {a.problem.hmw}
            </p>
            <dl className="flex flex-col gap-1 text-base">
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted">{he.artifacts.mainValue}</dt>
                <dd className="font-semibold text-ink">
                  <bdi>{a.problem.mainValue}</bdi>
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted">{he.artifacts.stakeholder}</dt>
                <dd className="font-semibold text-ink">
                  <bdi>{a.problem.stakeholder}</bdi>
                </dd>
              </div>
            </dl>
          </div>
        </Part>
      )}

      {a.ideas && (
        <Part stage="ideate-divergent" title={s.ideas}>
          <p className="-mt-1 text-sm text-muted">
            {he.artifacts.ideasCount(a.ideas.items.length, team)}
          </p>
          <IdeaWall items={a.ideas.items} chosenId={a.chosenIdea?.ideaId} />
        </Part>
      )}

      {a.ratings && (
        <Part stage="ideate-convergent" title={s.ratings}>
          <RatingList artifacts={a} />
        </Part>
      )}
    </div>
  );
}
