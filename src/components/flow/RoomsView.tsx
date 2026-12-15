"use client";

import { useEffect, useRef } from "react";
import { CircleAlert, Plus, RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import { roomsText } from "@/i18n/tutorial.he";
import type { LoadStatus, RoomSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { BackButton } from "./BackButton";
import type { Lockout } from "./Lockout";
import { RoomRow, type RoomJoinError } from "./RoomRow";

export interface RoomsViewProps {
  /** Unused since every student is in the one default workshop (kept for the dev showcase). */
  workshopName?: string;
  status: LoadStatus;
  rooms: RoomSummary[];
  /** A background refresh failed: the last list stays, a quiet line says so. */
  stale: boolean;
  onRefresh: () => void;
  /** The room whose password entry is open. */
  openId: string | null;
  onOpen: (teamId: string | null) => void;
  /** The room whose join request is running. */
  pendingId: string | null;
  joinError: RoomJoinError | null;
  /** Too many wrong room passwords: every room's entry waits for the countdown. */
  lockout: Lockout | null;
  onJoin: (teamId: string, password: string) => void;
  onEdit: () => void;
  /** Screen-level notice (the room is gone, the workshop closed). */
  notice: string | null;
  /** "New room" on top of the list (and the empty state's action): opens the create form. */
  onNewRoom: () => void;
  /** Only the dev showcase still has a choice screen to go back to; /team does not. */
  onBack?: () => void;
  /** Came back from the create form: move focus to the title (not on first load). */
  focusTitle?: boolean;
}

/**
 * /team: the rooms as one sheet of rows, with "new room" right under the title (never at the end
 * of a long list). Tap a room to type its password inline. No separate "new or join" screen.
 */
export function RoomsView(props: RoomsViewProps) {
  const { status, rooms, stale, onRefresh, notice, onNewRoom, onBack, focusTitle } = props;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle || onBack) title.current?.focus();
  }, [focusTitle, onBack]);
  const busy = props.pendingId !== null;
  // The empty state carries its own (bigger) invitation: no second button above it.
  const empty = status === "ready" && rooms.length === 0;

  return (
    <div className="flex flex-col gap-6">
      {onBack && <BackButton onClick={onBack} disabled={busy} />}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <h1
            ref={title}
            tabIndex={-1}
            className="text-2xl font-bold leading-tight text-ink focus:outline-none"
          >
            {roomsText.title}
          </h1>
          <p className="max-w-prose text-muted text-pretty">{roomsText.body}</p>
        </div>
        {!empty && (
          <Button
            variant="secondary"
            size="lg"
            onClick={onNewRoom}
            disabled={busy}
            className="shrink-0 self-start ps-3 sm:self-auto"
          >
            {/* The yellow note = something new (same tile the create screens use). */}
            <span
              aria-hidden
              className="grid size-7 place-items-center rounded-xs bg-note text-on-note shadow-note motion-safe:-rotate-3"
            >
              <Plus className="size-4" strokeWidth={2.75} />
            </span>
            {roomsText.newRoom}
          </Button>
        )}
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

      {status === "loading" ? (
        <LoadingRegion
          label={he.common.loading}
          className="flex flex-col divide-y divide-line rounded-lg border border-line"
        >
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex items-center gap-3 px-4 py-4">
              <Skeleton className="size-10" />
              <span className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-3 w-28" />
              </span>
              <Skeleton className="h-4 w-8" />
            </span>
          ))}
        </LoadingRegion>
      ) : status === "error" ? (
        <ErrorState
          title={he.team.loadError}
          body={he.common.loadErrorHint}
          onRetry={onRefresh}
          className="rounded-lg border border-line"
        />
      ) : empty ? (
        <EmptyState
          title={roomsText.emptyTitle}
          body={roomsText.emptyBody}
          action={
            <Button size="lg" onClick={onNewRoom}>
              <Plus aria-hidden className="size-5" />
              {roomsText.emptyAction}
            </Button>
          }
          className="rounded-lg border-2 border-dashed border-line"
        />
      ) : (
        <div className="flex flex-col gap-2">
          <ul
            aria-label={he.team.roomsLabel}
            className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface"
          >
            {rooms.map((room) => (
              <RoomRow
                key={room.id}
                room={room}
                open={props.openId === room.id}
                onToggle={() => props.onOpen(props.openId === room.id ? null : room.id)}
                pending={props.pendingId === room.id}
                busy={busy && props.pendingId !== room.id}
                error={props.joinError?.teamId === room.id ? props.joinError.message : null}
                lockout={props.lockout}
                onSubmit={(password) => props.onJoin(room.id, password)}
                onEdit={props.onEdit}
              />
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
            <p role="status" className={stale ? "text-danger" : "text-faint"}>
              {stale ? he.team.staleError : he.team.autoRefresh}
            </p>
            <Button variant="ghost" className="-me-3 text-muted" onClick={onRefresh}>
              <RefreshCw aria-hidden className="size-4" />
              {he.team.refresh}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
