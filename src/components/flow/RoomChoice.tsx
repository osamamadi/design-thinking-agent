"use client";

import { useEffect, useId, useRef } from "react";
import { ChevronLeft, CircleAlert, Lock, Plus } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";

export interface RoomChoiceProps {
  workshopName: string;
  onCreate: () => void;
  onJoin: () => void;
  /** Screen-level notice carried back to the choice (the workshop closed, ...). */
  notice?: string | null;
  /** Came back from a sub-view: move focus to the title so keyboard users are not lost. */
  focusTitle?: boolean;
}

/**
 * NOT USED on /team any more (docs/simplify-contract.md, Track C): the rooms list now carries the
 * "new room" button itself. Kept for the dev showcase (/dev/flow) and in case the choice returns.
 *
 * /team used to open here: open a new room, or join one a teammate already opened. Two rows in one
 * sheet, same weight. The tiles reuse the screen's objects: the yellow note (something new) and
 * the lock tile that every room row carries.
 */
export function RoomChoice(props: RoomChoiceProps) {
  const { workshopName, onCreate, onJoin, notice, focusTitle } = props;
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) title.current?.focus();
  }, [focusTitle]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-2">
        <h1
          ref={title}
          id={titleId}
          tabIndex={-1}
          className="text-2xl font-bold leading-tight text-ink focus:outline-none"
        >
          {he.team.title}
        </h1>
        <p className="max-w-prose text-muted">{he.team.body(workshopName)}</p>
      </div>

      {notice && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-ink"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
          {notice}
        </p>
      )}

      <ul
        aria-label={he.team.choiceLabel}
        className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface"
      >
        <li>
          <Option
            title={he.team.createOption}
            note={he.team.createOptionNote}
            onClick={onCreate}
            tile={
              <span className="grid size-12 place-items-center rounded-sm bg-note text-on-note shadow-note motion-safe:-rotate-3">
                <Plus className="size-5" strokeWidth={2.5} />
              </span>
            }
          />
        </li>
        <li>
          <Option
            title={he.team.joinOption}
            note={he.team.joinOptionNote}
            onClick={onJoin}
            tile={
              <span className="grid size-12 place-items-center rounded-sm bg-primary-soft text-primary-ink">
                <Lock className="size-5" />
              </span>
            }
          />
        </li>
      </ul>
    </div>
  );
}

function Option(props: {
  title: string;
  note: string;
  tile: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cx(
        "group flex min-h-24 w-full items-center gap-4 px-4 py-4 text-start sm:px-5",
        "hover:bg-paper/70 focus-visible:relative focus-visible:z-10",
      )}
    >
      <span aria-hidden className="shrink-0">
        {props.tile}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-lg font-semibold leading-snug text-ink">{props.title}</span>
        <span className="text-sm text-muted text-pretty">{props.note}</span>
      </span>
      {/* Forward points toward the inline end: left in RTL. */}
      <ChevronLeft
        aria-hidden
        className="size-5 shrink-0 text-faint group-hover:text-ink ltr:-scale-x-100"
      />
    </button>
  );
}
