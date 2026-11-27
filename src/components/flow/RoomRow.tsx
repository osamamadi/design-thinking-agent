"use client";

import { useId } from "react";
import { ChevronDown, Lock, LockOpen } from "lucide-react";
import { he } from "@/i18n/he";
import type { RoomSummary } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { MAX_TEAM_SIZE_UI } from "@/components/team/limits";
import type { Lockout } from "./Lockout";
import { RoomPasswordEntry } from "./RoomPasswordEntry";

/** A failed join, shown under that room's password field. */
export interface RoomJoinError {
  teamId: string;
  message: string;
}

export interface RoomRowProps {
  room: RoomSummary;
  open: boolean;
  onToggle: () => void;
  pending: boolean;
  /** Another room's request is running: this row waits. */
  busy: boolean;
  error: string | null;
  /** Too many wrong passwords (one lock for every room of the workshop). */
  lockout: Lockout | null;
  onSubmit: (password: string) => void;
  onEdit: () => void;
}

/**
 * One room in the list: lock, name, first names, seats. A free room opens its password entry
 * right under it. A full room, or one with no password yet ("not open yet"), is a plain row
 * (not a button) that says why.
 */
export function RoomRow(props: RoomRowProps) {
  const { room, open, onToggle, pending, busy, error, lockout, onSubmit, onEdit } = props;
  const id = useId();
  const full = room.memberCount >= MAX_TEAM_SIZE_UI;
  const closed = !room.open;
  const quiet = full || closed;
  const body = (
    <>
      <span
        aria-hidden
        className={cx(
          "grid size-10 shrink-0 place-items-center rounded-sm",
          closed
            ? "border-2 border-dashed border-line text-faint"
            : full
              ? "bg-surface-2 text-faint"
              : "bg-primary-soft text-primary-ink",
        )}
      >
        {closed ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cx(
            "text-start font-semibold break-anywhere",
            quiet ? "text-muted" : "text-ink",
          )}
        >
          <span dir={textDir(room.name)}>{room.name}</span>
        </span>
        <span className="text-start text-sm text-muted break-anywhere">
          {room.firstNames.length > 0 ? (
            room.firstNames.map((n, i) => (
              <span key={`${n}-${i}`}>
                <bdi>{n}</bdi>
                {i < room.firstNames.length - 1 && ", "}
              </span>
            ))
          ) : (
            <span className="text-faint">{he.team.emptyRoom}</span>
          )}
        </span>
        {/* Why it can't be entered, under the names (beside them it squeezes long names at 375). */}
        {quiet && (
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-start">
            <span className="rounded-xs bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">
              {closed ? he.team.notOpen : he.team.full}
            </span>
            {closed && <span className="text-xs text-faint">{he.team.notOpenNote}</span>}
          </span>
        )}
      </span>
      <Seats n={room.memberCount} quiet={quiet} />
    </>
  );

  if (quiet) {
    return (
      <li className="flex min-h-16 items-center gap-3 px-4 py-3">
        <span className="sr-only">
          {closed ? he.team.notOpenRoom(room.name) : he.team.fullRoom(room.name)}
        </span>
        <span aria-hidden className="contents">
          {body}
        </span>
      </li>
    );
  }

  return (
    <li className={cx("transition-colors", open && "bg-paper/70")}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-entry`}
        aria-label={`${he.team.openRoom(room.name)}, ${he.team.seatsSr(room.memberCount)}, ${he.team.lockedSr}`}
        onClick={onToggle}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start hover:bg-paper/70 focus-visible:relative focus-visible:z-10"
      >
        {body}
        <ChevronDown
          aria-hidden
          className={cx(
            "size-5 shrink-0 text-faint transition-transform motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={`${id}-entry`} hidden={!open}>
        {open && (
          <RoomPasswordEntry
            roomName={room.name}
            pending={pending}
            busy={busy}
            error={error}
            lockout={lockout}
            onSubmit={onSubmit}
            onEdit={onEdit}
            onCancel={onToggle}
          />
        )}
      </div>
    </li>
  );
}

/** "2/4" over four seats; a seat per member, filled from the inline start. */
function Seats({ n, quiet }: { n: number; quiet: boolean }) {
  return (
    <span aria-hidden className="flex shrink-0 flex-col items-end gap-1">
      <bdi
        dir="ltr"
        className={cx("text-sm font-semibold tabular-nums", quiet ? "text-muted" : "text-ink")}
      >
        {he.team.seats(n)}
      </bdi>
      <span className="flex gap-1">
        {Array.from({ length: MAX_TEAM_SIZE_UI }, (_, i) => (
          <span
            key={i}
            className={cx(
              "size-2 rounded-[3px]",
              i < n ? (quiet ? "bg-muted" : "bg-primary") : "border border-line",
            )}
          />
        ))}
      </span>
    </span>
  );
}
