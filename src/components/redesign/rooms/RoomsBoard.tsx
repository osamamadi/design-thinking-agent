"use client";

import { Plus, RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import type { RoomSummary } from "@/lib/types";
import { BigButton } from "../BigButton";
import { Lede, Title } from "../Frame";
import { RdEmpty, RdError, RdLoading } from "../States";
import { RoomItem } from "./RoomItem";

export interface RoomsBoardProps {
  workshopName: string;
  status: "loading" | "ready" | "error";
  rooms: RoomSummary[];
  openId: string | null;
  onOpen: (id: string | null) => void;
  joinError: { teamId: string; message: string } | null;
  onNewRoom: () => void;
  onRefresh: () => void;
}

/**
 * /team: title + one line about the workshop, "new room" right under it (visible without
 * scrolling on a laptop and a phone), then the rooms as big rows on the sheet.
 */
export function RoomsBoard(props: RoomsBoardProps) {
  const { workshopName, status, rooms, openId, onOpen, joinError, onNewRoom, onRefresh } = props;

  const head = (
    <div className="flex flex-col gap-3 px-6 pt-6 sm:px-10 sm:pt-10">
      <Title>{he.team.title}</Title>
      {/* he.team.body wraps the name in Unicode isolates, so the quote mark stays in place. */}
      <Lede>{he.team.body(workshopName)}</Lede>
    </div>
  );

  // "New room" sits right under the title, above the list, so it is on screen without scrolling.
  const newRoom = (
    <div className="px-6 pt-5 sm:px-10">
      <BigButton variant="secondary" onClick={onNewRoom} className="w-full sm:w-auto">
        <Plus aria-hidden />
        {he.team.newRoom}
      </BigButton>
    </div>
  );

  if (status === "loading")
    return (
      <div className="p-6 sm:p-10">
        <RdLoading rows={3} />
      </div>
    );
  if (status === "error")
    return (
      <>
        {head}
        <RdError title={he.team.loadError} onRetry={onRefresh} className="px-6 pb-10" />
      </>
    );
  if (rooms.length === 0)
    return (
      <>
        {head}
        <RdEmpty
          title={he.team.emptyTitle}
          body={he.team.emptyBody}
          className="px-6 pb-10"
          action={
            <BigButton onClick={onNewRoom}>
              <Plus aria-hidden />
              {he.team.newRoom}
            </BigButton>
          }
        />
      </>
    );

  return (
    <>
      {head}
      {newRoom}
      <ul
        aria-label={he.team.roomsLabel}
        className="mt-6 divide-y divide-line border-y border-line"
      >
        {rooms.map((room) => (
          <RoomItem
            key={room.id}
            room={room}
            open={openId === room.id}
            onToggle={() => onOpen(openId === room.id ? null : room.id)}
            error={joinError?.teamId === room.id ? joinError.message : null}
          />
        ))}
      </ul>
      <div className="flex flex-col gap-4 px-6 pb-5 pt-3 sm:px-10 sm:pb-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
          <p role="status" className="text-muted">
            {he.team.autoRefresh}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="-me-3 inline-flex min-h-11 items-center gap-2 rounded-md px-3 font-medium text-muted hover:bg-surface-2 hover:text-ink"
          >
            <RefreshCw aria-hidden className="size-4" />
            {he.team.refresh}
          </button>
        </div>
      </div>
    </>
  );
}
