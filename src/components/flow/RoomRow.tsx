"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Lock } from "lucide-react";
import { he } from "@/i18n/he";
import type { RoomSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { MAX_TEAM_SIZE_UI } from "@/components/team/limits";
import { CodeInput } from "./CodeInput";
import { LockoutNote, useLockout, type Lockout } from "./Lockout";
import { TEAM_CODE_LENGTH } from "./routes";

/** A failed join, shown under that room's code field. */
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
  /** Too many wrong room codes (one lock for every room of the workshop). */
  lockout: Lockout | null;
  onSubmit: (code: string) => void;
  onEdit: () => void;
}

/**
 * One room in the list: lock, name, first names, seats. A free room opens its 4-digit code entry
 * right under it; a full room is a plain row (not a button) that says it is full.
 */
export function RoomRow(props: RoomRowProps) {
  const { room, open, onToggle, pending, busy, error, lockout, onSubmit, onEdit } = props;
  const id = useId();
  const full = room.memberCount >= MAX_TEAM_SIZE_UI;
  const body = (
    <>
      <span
        aria-hidden
        className={cx(
          "grid size-10 shrink-0 place-items-center rounded-sm",
          full ? "bg-surface-2 text-faint" : "bg-primary-soft text-primary-ink",
        )}
      >
        <Lock className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cx(
            "text-start font-semibold break-anywhere",
            full ? "text-muted" : "text-ink",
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
      </span>
      <Seats n={room.memberCount} full={full} />
    </>
  );

  if (full) {
    return (
      <li className="flex min-h-16 items-center gap-3 px-4 py-3">
        <span className="sr-only">{he.team.fullRoom(room.name)}</span>
        <span aria-hidden className="contents">
          {body}
        </span>
        <span className="shrink-0 rounded-xs bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">
          {he.team.full}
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
          <CodeEntry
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
function Seats({ n, full }: { n: number; full: boolean }) {
  return (
    <span aria-hidden className="flex shrink-0 flex-col items-end gap-1">
      <bdi
        dir="ltr"
        className={cx("text-sm font-semibold tabular-nums", full ? "text-muted" : "text-ink")}
      >
        {he.team.seats(n)}
      </bdi>
      <span className="flex gap-1">
        {Array.from({ length: MAX_TEAM_SIZE_UI }, (_, i) => (
          <span
            key={i}
            className={cx(
              "size-2 rounded-[3px]",
              i < n ? (full ? "bg-muted" : "bg-primary") : "border border-line",
            )}
          />
        ))}
      </span>
    </span>
  );
}

interface CodeEntryProps {
  roomName: string;
  pending: boolean;
  busy: boolean;
  error: string | null;
  lockout: Lockout | null;
  onSubmit: (code: string) => void;
  onEdit: () => void;
  onCancel: () => void;
}

function CodeEntry(props: CodeEntryProps) {
  const { roomName, pending, busy, error, lockout, onSubmit, onEdit, onCancel } = props;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [short, setShort] = useState(false);
  const left = useLockout(lockout);
  const locked = left > 0;
  const message = short ? he.team.incomplete(TEAM_CODE_LENGTH) : error;

  useEffect(() => input.current?.focus(), []);

  return (
    <form
      noValidate
      aria-label={he.team.enterTitle(roomName)}
      className="flex flex-col gap-2 px-4 pb-5 pt-1 sm:ps-17"
      onSubmit={(e) => {
        e.preventDefault();
        if (locked || pending) return;
        if (code.length !== TEAM_CODE_LENGTH) return setShort(true);
        onSubmit(code);
      }}
    >
      <label htmlFor={`${id}-code`} className="text-sm font-semibold text-ink">
        {he.team.codeLabel}
      </label>
      <div className="w-full sm:max-w-56">
        <CodeInput
          ref={input}
          id={`${id}-code`}
          size="md"
          length={TEAM_CODE_LENGTH}
          value={code}
          disabled={pending}
          invalid={!!message || locked}
          describedBy={`${id}-hint ${id}-error`}
          onChange={(v) => {
            setCode(v);
            setShort(false);
            onEdit();
          }}
        />
      </div>
      <p id={`${id}-hint`} className="text-sm text-faint">
        {he.team.codeHint}
      </p>
      <div id={`${id}-error`} className="min-h-5 [&>p]:justify-start">
        {lockout && (!message || locked) ? (
          <LockoutNote lockout={lockout} left={left} />
        ) : (
          <p role="alert" className="text-sm text-danger">
            {message}
          </p>
        )}
      </div>
      <div className="flex gap-2 sm:max-w-sm">
        <Button
          type="submit"
          size="lg"
          className="flex-1 sm:flex-none"
          loading={pending}
          disabled={locked || busy}
          loadingLabel={he.team.entering}
        >
          {he.team.enterSubmit}
        </Button>
        <Button type="button" size="lg" variant="ghost" disabled={pending} onClick={onCancel}>
          {he.team.cancel}
        </Button>
      </div>
    </form>
  );
}
