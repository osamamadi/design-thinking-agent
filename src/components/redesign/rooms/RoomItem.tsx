"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { he } from "@/i18n/he";
import type { RoomSummary } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { BigButton } from "../BigButton";
import { PasswordInput } from "./PasswordInput";
import { Seats } from "./Seats";

export interface RoomItemProps {
  room: RoomSummary;
  open: boolean;
  onToggle: () => void;
  /** Server answer for this room, already in Hebrew. */
  error: string | null;
  pending?: boolean;
}

/**
 * One room = one big row on the sheet: name (large), first names, seats as pins. A free room is a
 * button that opens its password right under it. Full / not-open-yet rooms are quiet, not buttons,
 * and say why in words.
 */
export function RoomItem({ room, open, onToggle, error, pending }: RoomItemProps) {
  const id = useId();
  const full = room.memberCount >= 4;
  const closed = !room.open;
  const quiet = full || closed;

  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className={cx(
            "text-start text-xl font-semibold leading-snug break-anywhere",
            quiet ? "text-muted" : "text-ink",
          )}
        >
          {/* Inline isolate: an English name keeps its own order but the row's RTL alignment. */}
          <span dir={textDir(room.name)}>{room.name}</span>
        </span>
        <span className="text-start text-base text-muted break-anywhere">
          {room.firstNames.length > 0
            ? room.firstNames.map((n, i) => (
                <span key={`${n}-${i}`}>
                  <bdi>{n}</bdi>
                  {i < room.firstNames.length - 1 && ", "}
                </span>
              ))
            : he.team.emptyRoom}
        </span>
        {quiet && (
          <span className="mt-1 flex flex-wrap items-baseline gap-x-2 text-start text-sm">
            <span className="font-semibold text-ink">
              {closed ? he.team.notOpen : he.team.full}
            </span>
            {closed && <span className="text-muted">{he.team.notOpenNote}</span>}
          </span>
        )}
      </span>
      <Seats n={room.memberCount} quiet={quiet} />
    </>
  );

  if (quiet)
    return (
      <li className="flex min-h-24 items-center gap-4 px-5 py-4 sm:px-7">
        <span className="sr-only">
          {closed ? he.team.notOpenRoom(room.name) : he.team.fullRoom(room.name)}
        </span>
        <span aria-hidden className="contents">
          {body}
        </span>
      </li>
    );

  return (
    <li className={cx(open && "bg-paper")}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-entry`}
        aria-label={`${he.team.openRoom(room.name)}, ${he.team.seatsSr(room.memberCount)}, ${he.team.lockedSr}`}
        onClick={onToggle}
        className="flex min-h-24 w-full items-center gap-4 px-5 py-4 text-start hover:bg-paper focus-visible:relative focus-visible:z-10 focus-visible:outline-offset-[-4px] sm:px-7"
      >
        {body}
        <ChevronDown
          aria-hidden
          className={cx(
            "size-6 shrink-0 text-faint motion-safe:transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={`${id}-entry`} hidden={!open}>
        {open && <Entry roomName={room.name} error={error} pending={pending} onCancel={onToggle} />}
      </div>
    </li>
  );
}

function Entry(props: {
  roomName: string;
  error: string | null;
  pending?: boolean;
  onCancel: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  useEffect(() => input.current?.focus(), []);
  return (
    <form
      noValidate
      aria-label={he.team.enterTitle(props.roomName)}
      className="flex flex-col gap-5 px-5 pb-7 pt-1 sm:px-7"
      onSubmit={(e) => {
        e.preventDefault();
        // TODO(developer): onJoin(room.id, password) + lockout (see RoomPasswordEntry).
      }}
    >
      <div className="sm:max-w-md">
        <PasswordInput
          ref={input}
          id={`${id}-pw`}
          label={he.password.label}
          value={password}
          onChange={setPassword}
          hints={[he.team.passwordHint]}
          error={props.error}
          disabled={props.pending}
        />
      </div>
      <div className="flex gap-2 sm:max-w-md">
        <BigButton
          type="submit"
          className="flex-1"
          loading={props.pending}
          loadingLabel={he.team.entering}
        >
          {he.team.enterSubmit}
        </BigButton>
        <BigButton variant="ghost" onClick={props.onCancel} disabled={props.pending}>
          {he.team.cancel}
        </BigButton>
      </div>
    </form>
  );
}
