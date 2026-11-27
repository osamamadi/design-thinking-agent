"use client";

import { useEffect, useRef } from "react";
import { CircleAlert, Plus, RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import type { LoadStatus, RoomSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { BackButton } from "./BackButton";
import type { Lockout } from "./Lockout";
import { RoomRow, type RoomJoinError } from "./RoomRow";

export interface RoomsViewProps {
  workshopName: string;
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
  /** From the empty state: no rooms yet, open the first one. */
  onNewRoom: () => void;
  /** Back to the choice (open a new room / join one). */
  onBack: () => void;
}

/** /team "join a room": the workshop's rooms as one sheet of rows; tap one to type its password. */
export function RoomsView(props: RoomsViewProps) {
  const { workshopName, status, rooms, stale, onRefresh, notice, onNewRoom, onBack } = props;
  const title = useRef<HTMLHeadingElement>(null);
  // Arrived from the choice: keyboard and screen-reader users land on the new view's title.
  useEffect(() => title.current?.focus(), []);

  return (
    <div className="flex flex-col gap-6">
      <BackButton onClick={onBack} disabled={props.pendingId !== null} />
      <div className="flex min-w-0 flex-col gap-2">
        <h1
          ref={title}
          tabIndex={-1}
          className="text-2xl font-bold leading-tight text-ink focus:outline-none"
        >
          {he.team.joinTitle}
        </h1>
        <p className="max-w-prose text-muted">{he.team.joinBody(workshopName)}</p>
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
      ) : rooms.length === 0 ? (
        <EmptyState
          title={he.team.emptyTitle}
          body={he.team.joinEmptyBody}
          action={
            <Button size="lg" onClick={onNewRoom}>
              <Plus aria-hidden className="size-5" />
              {he.team.createOption}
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
                busy={props.pendingId !== null && props.pendingId !== room.id}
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
