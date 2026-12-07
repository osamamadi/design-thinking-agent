"use client";

import { he } from "@/i18n/he";
import type { Artifacts, LoadStatus } from "@/lib/types";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { ChosenIdeaBody } from "./ChosenIdeaBody";
import { PersonaBody, ProblemBody, ValuesBody } from "./DefineSections";
import { IdeasBoard } from "./IdeasBoard";
import { LaterSections } from "./LaterSections";
import { RatingsBody } from "./RatingsBody";
import { Section } from "./Section";
import { ideaCounts, ideaNumbers, presentKeys, type ArtifactKey } from "./logic";

/** team = the chat panel; admin = the admin team view; summary = the end screen (read-only). */
export type BoardAudience = "team" | "admin" | "summary";

export interface ArtifactsBoardProps {
  status: LoadStatus;
  artifacts: Artifacts | null | undefined;
  /** Sections to mark "updated" (from useArtifactUpdates). */
  updated?: ReadonlySet<ArtifactKey>;
  /** "team" = the chat panel (talk-to-the-companion copy); "admin" = the admin team view. */
  audience?: BoardAudience;
  onRetry?: () => void;
  /** Admin page width: the ideas board gets more columns. */
  wide?: boolean;
  headingLevel?: 2 | 3;
  /** Students in the chat: opens the wireframe editor (labels and order). Absent = read-only. */
  onEditWireframe?: () => void;
}

const NONE: ReadonlySet<ArtifactKey> = new Set();

/**
 * Read-only wall of what the team saved, in the order the stages make it. A section appears only
 * once its artifact exists. Nothing here is editable: changes happen by talking to the companion.
 */
export function ArtifactsBoard(props: ArtifactsBoardProps) {
  const {
    status,
    artifacts,
    updated = NONE,
    audience = "team",
    onRetry,
    wide,
    headingLevel,
    onEditWireframe,
  } = props;
  const a = he.artifacts;

  if (status === "loading") return <BoardSkeleton />;
  if (status === "error")
    return (
      <ErrorState compact title={a.loadError} body={he.common.loadErrorHint} onRetry={onRetry} />
    );

  const keys = presentKeys(artifacts);
  if (!artifacts || keys.length === 0) return <BoardEmpty audience={audience} />;

  const { persona, problem, values, ideas, ratings, chosenIdea } = artifacts;
  const numbers = ideaNumbers(ideas);
  const ideaItems = ideas?.items ?? [];
  const chosen = chosenIdea ? ideaItems.find((i) => i.id === chosenIdea.ideaId) : undefined;
  const counts = ideaCounts(ideaItems);
  const has = (k: ArtifactKey) => keys.includes(k);
  const common = { headingLevel };

  return (
    <div className="flex flex-col gap-7">
      {has("persona") && persona && (
        <Section
          {...common}
          kind="persona"
          title={a.sections.persona}
          updated={updated.has("persona")}
        >
          <PersonaBody persona={persona} />
        </Section>
      )}
      {has("problem") && problem && (
        <Section
          {...common}
          kind="problem"
          title={a.sections.problem}
          updated={updated.has("problem")}
        >
          <ProblemBody problem={problem} />
        </Section>
      )}
      {has("values") && values && (
        <Section
          {...common}
          kind="values"
          title={a.sections.values}
          updated={updated.has("values")}
        >
          <ValuesBody values={values} />
        </Section>
      )}
      {has("ideas") && (
        <Section
          {...common}
          kind="ideas"
          title={a.sections.ideas}
          meta={
            audience !== "admin"
              ? a.ideasCount(counts.total, counts.team)
              : a.ideasCountAdmin(counts.total, counts.team)
          }
          updated={updated.has("ideas")}
        >
          <IdeasBoard items={ideaItems} chosenId={chosenIdea?.ideaId} wide={wide} />
        </Section>
      )}
      {has("ratings") && ratings && (
        <Section
          {...common}
          kind="ratings"
          title={a.sections.ratings}
          updated={updated.has("ratings")}
        >
          <RatingsBody
            ratings={ratings}
            ideas={ideaItems}
            numbers={numbers}
            chosenId={chosenIdea?.ideaId}
          />
        </Section>
      )}
      {has("chosenIdea") && chosenIdea && (
        <Section
          {...common}
          kind="chosenIdea"
          title={audience === "admin" ? a.adminSections.chosenIdea : a.sections.chosenIdea}
          updated={updated.has("chosenIdea")}
        >
          <ChosenIdeaBody
            chosen={chosenIdea}
            idea={chosen}
            number={numbers.get(chosenIdea.ideaId)}
          />
        </Section>
      )}
      <LaterSections
        artifacts={artifacts}
        keys={keys}
        updated={updated}
        headingLevel={headingLevel}
        onEditWireframe={audience === "team" ? onEditWireframe : undefined}
        wide={wide}
      />
    </div>
  );
}

function BoardEmpty({ audience }: { audience: BoardAudience }) {
  const a = he.artifacts;
  return (
    <div className="flex flex-col items-center gap-5 py-8 text-center">
      <div aria-hidden className="relative flex items-end gap-3">
        <span className="size-14 rounded-xs border-2 border-dashed border-line bg-surface/60 motion-safe:-rotate-[4deg]" />
        <span className="relative size-16 rounded-xs border-2 border-dashed border-line bg-surface/60 motion-safe:rotate-[3deg]">
          <span className="absolute -top-2 start-1/2 size-3.5 rounded-full bg-note shadow-note ltr:-translate-x-1/2 rtl:translate-x-1/2" />
        </span>
        <span className="size-12 rounded-xs border-2 border-dashed border-line bg-surface/60 motion-safe:rotate-[-1deg]" />
      </div>
      {audience === "team" ? (
        <div className="flex max-w-xs flex-col gap-1.5">
          <p className="text-base font-semibold text-ink">{a.emptyTitle}</p>
          <p className="text-sm text-muted text-balance">{a.emptyBody}</p>
        </div>
      ) : (
        <p className="text-sm text-muted">
          {audience === "summary" ? a.summaryEmpty : a.adminEmpty}
        </p>
      )}
    </div>
  );
}

function BoardSkeleton() {
  return (
    <LoadingRegion label={he.common.loading} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-20 rounded-md" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-14 rounded-md" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-24 rounded-xs" />
        <Skeleton className="h-24 rounded-xs" />
      </div>
    </LoadingRegion>
  );
}
