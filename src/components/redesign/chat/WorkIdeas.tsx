import { Check, Pencil } from "lucide-react";
import { he } from "@/i18n/he";
import type { Artifacts, IdeaItem, Level } from "@/lib/types";
import { Logo } from "@/components/ui/Logo";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";

const TILTS = ["rd-tilt-a", "rd-tilt-b", "rd-tilt-c"];

/**
 * The idea wall: the team's ideas are yellow post-its (slightly tilted, with the writer's name),
 * the companion's are straight white cards with a dashed indigo edge. The chosen one gets a green
 * ring and a "chosen" tag.
 */
export function IdeaWall({ items, chosenId }: { items: IdeaItem[]; chosenId?: string }) {
  return (
    <ul className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
      {items.map((idea, i) => {
        const team = idea.author === "team";
        const chosen = idea.id === chosenId;
        return (
          <li
            key={idea.id}
            className={cx(
              "flex flex-col justify-between gap-3 p-4",
              team
                ? cx("rd-note", TILTS[i % 3])
                : "rounded-md border-2 border-dashed border-primary/45 bg-surface text-ink",
              chosen && "ring-[3px] ring-stage-converge ring-offset-2 ring-offset-paper",
            )}
          >
            <p
              dir={textDir(idea.text)}
              className="text-start text-base font-medium leading-snug break-anywhere"
            >
              {idea.text}
            </p>
            <span className="flex items-center justify-between gap-2 text-sm">
              <span
                className={cx(
                  "inline-flex items-center gap-1.5",
                  team ? "text-on-note" : "text-primary-ink",
                )}
              >
                {team ? <Pencil aria-hidden className="size-3.5" /> : <Logo className="size-4!" />}
                <span className="sr-only">
                  {team ? he.artifacts.teamIdea : he.artifacts.companionIdea}:{" "}
                </span>
                <bdi>
                  {team
                    ? idea.authorName || he.artifacts.teamFallbackName
                    : he.artifacts.companionName}
                </bdi>
              </span>
              {chosen && (
                <span className="inline-flex items-center gap-1 rounded-xs bg-stage-converge-soft px-2 font-semibold text-stage-converge-ink">
                  <Check aria-hidden className="size-3.5" />
                  {he.artifacts.chosen}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const BARS: Record<Level, number> = { low: 1, medium: 2, high: 3 };

/** Each rated idea: its text, then three words with a 3-bar meter. No matrix: fewer things to read. */
export function RatingList({ artifacts }: { artifacts: Artifacts }) {
  const ideas = artifacts.ideas?.items ?? [];
  const keys = ["desirability", "feasibility", "viability"] as const;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {(artifacts.ratings?.items ?? []).map((r) => {
        const idea = ideas.find((i) => i.id === r.ideaId);
        return (
          <li key={r.ideaId} className="flex flex-col gap-2 py-3 first:pt-0">
            <p
              dir={textDir(idea?.text ?? "")}
              className="text-start font-medium text-ink break-anywhere"
            >
              {idea?.text ?? he.artifacts.ideaGone}
            </p>
            <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {keys.map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <dt className="text-muted">{he.artifacts.dfv[k]}</dt>
                  <dd className="flex items-center gap-1.5 font-semibold text-ink">
                    <span aria-hidden className="flex items-end gap-0.5">
                      {[1, 2, 3].map((b) => (
                        <span
                          key={b}
                          className={cx(
                            "w-1.5 rounded-[1px]",
                            b === 1 ? "h-2" : b === 2 ? "h-3" : "h-4",
                            b <= BARS[r[k]] ? "bg-stage-converge" : "bg-line",
                          )}
                        />
                      ))}
                    </span>
                    {he.artifacts.levelsFem[r[k]]}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
