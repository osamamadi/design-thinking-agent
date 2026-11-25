import { Check, PencilLine } from "lucide-react";
import { he } from "@/i18n/he";
import type { IdeaItem } from "@/lib/types";
import { Logo } from "@/components/ui/Logo";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";

export interface IdeasBoardProps {
  items: IdeaItem[];
  chosenId?: string;
  /** Admin page: more columns. */
  wide?: boolean;
}

// A hand-pinned wall, not a grid of cards: team notes lean a little, each a different way.
// (motion-safe, like every tilted note in the app.)
const TILTS = [
  "motion-safe:-rotate-[1.4deg]",
  "motion-safe:rotate-[1deg]",
  "motion-safe:-rotate-[0.5deg]",
  "motion-safe:rotate-[1.6deg]",
  "motion-safe:rotate-[0.4deg]",
];

/**
 * Team ideas = yellow post-its, tilted, with a pencil and the writer's name.
 * Companion ideas = straight white cards with a dashed indigo edge, the companion mark and a label.
 * Different in colour, shape, angle, icon and words, so no one has to rely on colour.
 */
export function IdeasBoard({ items, chosenId, wide }: IdeasBoardProps) {
  return (
    <ol
      className={cx(
        "grid gap-x-3 gap-y-4 pt-1",
        wide ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "grid-cols-2",
      )}
    >
      {items.map((idea, i) => (
        <IdeaNote
          key={idea.id}
          idea={idea}
          number={i + 1}
          chosen={idea.id === chosenId}
          tilt={TILTS[i % TILTS.length]}
        />
      ))}
    </ol>
  );
}

function IdeaNote({
  idea,
  number,
  chosen,
  tilt,
}: {
  idea: IdeaItem;
  number: number;
  chosen: boolean;
  tilt: string;
}) {
  const team = idea.author === "team";
  const name = team
    ? idea.authorName?.trim() || he.artifacts.teamFallbackName
    : he.artifacts.companionName;
  return (
    <li
      className={cx(
        "relative flex min-w-0 flex-col gap-2 p-3",
        team
          ? cx("rounded-xs bg-note text-on-note shadow-note", tilt)
          : "rounded-md border-2 border-dashed border-primary/45 bg-surface text-ink",
        chosen && "ring-[3px] ring-stage-converge-ink ring-offset-2 ring-offset-surface",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cx(
            "text-xs font-bold tabular-nums",
            team ? "text-on-note/75" : "text-primary-ink",
          )}
        >
          <span className="sr-only">{he.artifacts.ideaNumber(number)}, </span>
          <span aria-hidden>{number}</span>
        </span>
        <span className="sr-only">
          {team ? he.artifacts.teamIdea : he.artifacts.companionIdea}
          {chosen ? `, ${he.artifacts.chosenMark}` : ""}
        </span>
        {chosen && (
          <span
            aria-hidden
            className="ms-auto inline-flex items-center gap-1 rounded-xs bg-stage-converge px-1.5 py-0.5 text-xs font-semibold text-on-note"
          >
            <Check className="size-3.5" strokeWidth={3} />
            {he.artifacts.chosen}
          </span>
        )}
      </div>
      <p dir={textDir(idea.text)} className="text-start text-sm leading-5 break-anywhere">
        {idea.text}
      </p>
      <p
        className={cx(
          "mt-auto flex min-w-0 items-center gap-1.5 text-xs",
          team ? "text-on-note/80" : "text-muted",
        )}
      >
        {team ? (
          <PencilLine aria-hidden className="size-3.5 shrink-0" />
        ) : (
          <Logo className="size-4!" />
        )}
        <bdi className="min-w-0 truncate">{name}</bdi>
      </p>
    </li>
  );
}
