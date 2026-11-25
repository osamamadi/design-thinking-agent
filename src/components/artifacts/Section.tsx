import { he } from "@/i18n/he";
import { stageTone } from "@/components/gamification/stages";
import { cx } from "@/components/ui/cx";
import { artifactStage, type ArtifactKey } from "./logic";

export interface SectionProps {
  kind: ArtifactKey;
  title: string;
  /** Short fact next to the title (e.g. "9 ideas, 6 yours"). */
  meta?: React.ReactNode;
  updated?: boolean;
  headingLevel?: 2 | 3;
  children: React.ReactNode;
}

/**
 * One artifact on the wall: a heading with the dot of the stage that made it, then the content.
 * "Updated" = an indigo halo (motion only) plus a label that is always there, so reduced motion
 * still says it.
 */
export function Section({ kind, title, meta, updated, headingLevel = 3, children }: SectionProps) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const tone = stageTone[artifactStage[kind]];
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div
        className={cx(
          "-mx-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm px-2 py-1",
          updated && "motion-safe:animate-flash",
        )}
      >
        <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", tone.fill)} />
        <H className={cx("text-sm font-semibold", tone.ink)}>{title}</H>
        {meta && <span className="text-xs text-faint">{meta}</span>}
        {updated && <UpdatedMark />}
      </div>
      {children}
    </section>
  );
}

function UpdatedMark() {
  return (
    <span className="ms-auto inline-flex items-center gap-1.5 rounded-xs bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-primary-ink">
      <span aria-hidden className="relative grid size-2 place-items-center">
        <span className="absolute inset-0 rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
        <span className="relative size-2 rounded-full bg-primary" />
      </span>
      {he.artifacts.updated}
    </span>
  );
}
