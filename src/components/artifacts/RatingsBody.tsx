import { he } from "@/i18n/he";
import type { IdeaItem, RatingsArtifact } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { LevelChip } from "./LevelChip";
import { placeRatings, slotOffset, type MatrixPoint } from "./logic";

export interface RatingsBodyProps {
  ratings: RatingsArtifact;
  ideas: IdeaItem[];
  numbers: ReadonlyMap<string, number>;
  chosenId?: string;
}

/** The team's own ratings: where each idea sits (innovation x complexity), then D/F/V per idea. */
export function RatingsBody({ ratings, ideas, numbers, chosenId }: RatingsBodyProps) {
  const points = placeRatings(ratings.items, numbers);
  const byId = new Map(ideas.map((i) => [i.id, i]));
  return (
    <div className="flex flex-col gap-5">
      <Matrix points={points} byId={byId} chosenId={chosenId} />
      <DfvTable points={points} ratings={ratings} />
    </div>
  );
}

function ideaName(p: MatrixPoint) {
  return p.number === null ? he.artifacts.ideaGone : he.artifacts.ideaNumber(p.number);
}

function Matrix({
  points,
  byId,
  chosenId,
}: {
  points: MatrixPoint[];
  byId: ReadonlyMap<string, IdeaItem>;
  chosenId?: string;
}) {
  const a = he.artifacts;
  return (
    <figure role="group" aria-label={a.matrixLabel} className="flex flex-col gap-2">
      <ul className="sr-only">
        {points.map((p) => (
          <li key={p.ideaId}>
            {a.matrixPoint(ideaName(p), a.levelsFem[p.innovation], a.levelsFem[p.complexity])}
            {p.ideaId === chosenId ? `, ${a.chosenMark}` : ""}
          </li>
        ))}
      </ul>
      <div
        aria-hidden
        className="grid w-full max-w-[19rem] grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 text-xs text-faint"
      >
        <div className="flex flex-col items-end justify-between py-1 text-end">
          <span>{a.axisHigh}</span>
          <span className="font-semibold text-muted">{a.innovation}</span>
          <span>{a.axisLow}</span>
        </div>
        <div className="relative aspect-square rounded-sm border border-line bg-paper">
          <span className="absolute inset-y-2 start-1/2 border-s border-dashed border-line" />
          <span className="absolute inset-x-2 top-1/2 border-t border-dashed border-line" />
          {points.map((p) => (
            <Dot
              key={p.ideaId}
              point={p}
              idea={byId.get(p.ideaId)}
              chosen={p.ideaId === chosenId}
            />
          ))}
        </div>
        <span />
        <div className="flex items-start justify-between gap-2">
          <span>{a.axisLow}</span>
          <span className="font-semibold text-muted">{a.complexity}</span>
          <span>{a.axisHigh}</span>
        </div>
      </div>
    </figure>
  );
}

function Dot({ point, idea, chosen }: { point: MatrixPoint; idea?: IdeaItem; chosen: boolean }) {
  const { dx, dy } = slotOffset(point.slot, point.slotCount);
  const team = idea?.author !== "companion";
  return (
    <span
      style={{
        insetInlineStart: `${point.x * 100}%`,
        bottom: `${point.y * 100}%`,
        marginInlineStart: dx,
        marginBottom: -dy,
      }}
      className={cx(
        "absolute grid size-7 translate-y-1/2 place-items-center text-xs font-bold tabular-nums ltr:-translate-x-1/2 rtl:translate-x-1/2",
        chosen
          ? "rounded-full bg-stage-converge text-on-note shadow-note ring-2 ring-stage-converge-ink ring-offset-1 ring-offset-paper"
          : team
            ? "rounded-xs bg-note text-on-note shadow-note"
            : "rounded-xs border-2 border-dashed border-primary/60 bg-surface text-primary-ink",
      )}
    >
      {point.number ?? "?"}
    </span>
  );
}

function DfvTable({ points, ratings }: { points: MatrixPoint[]; ratings: RatingsArtifact }) {
  const a = he.artifacts;
  const byId = new Map(ratings.items.map((r) => [r.ideaId, r]));
  const cols = ["desirability", "feasibility", "viability"] as const;
  return (
    <div className="scrollbar-thin -mx-1 overflow-x-auto px-1">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{a.dfvCaption}</caption>
        <thead>
          <tr className="border-b border-line text-xs text-faint">
            <th scope="col" className="pb-1.5 pe-2 text-start font-medium">
              {a.dfv.idea}
            </th>
            {cols.map((c) => (
              <th key={c} scope="col" className="px-1 pb-1.5 text-start font-medium">
                {a.dfv[c]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((p) => {
            const r = byId.get(p.ideaId);
            if (!r) return null;
            return (
              <tr key={p.ideaId} className="border-b border-line/60 last:border-0">
                <th
                  scope="row"
                  className="py-1.5 pe-2 text-start font-semibold tabular-nums text-ink"
                >
                  <span className="sr-only">{ideaName(p)}</span>
                  <span aria-hidden>{p.number ?? "?"}</span>
                </th>
                {cols.map((c) => (
                  <td key={c} className="px-1 py-1.5">
                    <LevelChip level={r[c]} />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
