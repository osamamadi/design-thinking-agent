"use client";

import { useId, useState } from "react";
import { ArrowLeftRight, UserMinus } from "lucide-react";
import { he } from "@/i18n/he";
import type { AdminTeamRow } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { MAX_TEAM_SIZE_UI } from "@/components/team/limits";

/** Admin move / remove: state from the screen, which owns the requests and the refresh. */
export interface MemberActionsProps {
  pending: { uid: string; kind: "move" | "remove" } | null;
  error: { uid: string; message: string } | null;
  onMove: (teamId: string, uid: string, toTeamId: string) => void;
  onRemove: (teamId: string, uid: string) => void;
  /** Clears a shown error when the lecturer starts over. */
  onReset?: () => void;
}

export interface RoomMembersProps {
  team: AdminTeamRow;
  /** Every room of the workshop (move targets = the others). */
  teams: AdminTeamRow[];
  actions: MemberActionsProps;
}

/** The members of one room, each with "move" and "remove" (both confirm inline first). */
export function RoomMembers({ team, teams, actions }: RoomMembersProps) {
  const others = teams.filter((t) => t.teamId !== team.teamId);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-faint">{he.admin.membersOf(team.name)}</p>
      {team.members.length === 0 ? (
        <p className="text-sm text-muted">{he.admin.emptyRoomNote}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface">
          {team.members.map((m) => (
            <MemberRow key={m.uid} team={team} member={m} others={others} actions={actions} />
          ))}
        </ul>
      )}
    </div>
  );
}

type Mode = "idle" | "move" | "remove";

function MemberRow({
  team,
  member,
  others,
  actions,
}: {
  team: AdminTeamRow;
  member: { uid: string; name: string };
  others: AdminTeamRow[];
  actions: MemberActionsProps;
}) {
  const id = useId();
  const [mode, setMode] = useState<Mode>("idle");
  const [target, setTarget] = useState("");
  const pending = actions.pending?.uid === member.uid ? actions.pending.kind : null;
  const error = actions.error?.uid === member.uid ? actions.error.message : null;
  const busy = actions.pending !== null;
  const targetTeam = others.find((t) => t.teamId === target);
  const start = (next: Mode) => {
    actions.onReset?.();
    setTarget("");
    setMode(next);
  };

  return (
    <li className="flex flex-col gap-3 px-3 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex min-w-40 flex-1 items-center gap-2">
          <Avatar name={member.name} seed={member.uid} size="sm" />
          <bdi className="min-w-0 text-sm font-medium text-ink break-anywhere">{member.name}</bdi>
        </span>
        {mode === "idle" && (
          <span className="flex gap-1">
            <Button variant="ghost" disabled={busy} onClick={() => start("move")}>
              <ArrowLeftRight aria-hidden className="size-4" />
              {he.admin.move}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              className="text-danger"
              onClick={() => start("remove")}
            >
              <UserMinus aria-hidden className="size-4 rtl:-scale-x-100" />
              {he.admin.remove}
            </Button>
          </span>
        )}
      </div>

      {mode === "move" && (
        <div
          role="group"
          aria-labelledby={`${id}-move`}
          className="flex flex-col gap-2 rounded-md bg-surface-2 px-3 py-3"
        >
          <label id={`${id}-move`} htmlFor={`${id}-to`} className="text-sm font-medium text-ink">
            {he.admin.moveToFor(member.name)}
          </label>
          {others.length === 0 ? (
            <p className="text-sm text-muted">{he.admin.noOtherRooms}</p>
          ) : (
            <select
              id={`${id}-to`}
              value={target}
              disabled={pending !== null}
              onChange={(e) => setTarget(e.target.value)}
              className="min-h-11 w-full max-w-md rounded-md border border-line bg-surface px-3 text-sm text-ink"
            >
              <option value="" disabled>
                {he.admin.pickRoom}
              </option>
              {others.map((t) => {
                const free = MAX_TEAM_SIZE_UI - t.members.length;
                return (
                  <option key={t.teamId} value={t.teamId} disabled={free <= 0}>
                    {he.admin.roomOption(t.name, he.admin.freeSeats(free))}
                  </option>
                );
              })}
            </select>
          )}
          {targetTeam && (
            <p className="text-sm text-ink">{he.admin.moveConfirm(member.name, targetTeam.name)}</p>
          )}
          <Actions
            doLabel={he.admin.moveDo}
            loadingLabel={he.admin.moving}
            pending={pending === "move"}
            disabled={!targetTeam || (busy && pending !== "move")}
            retry={!!error}
            onDo={() => targetTeam && actions.onMove(team.teamId, member.uid, targetTeam.teamId)}
            onCancel={() => start("idle")}
          />
        </div>
      )}

      {mode === "remove" && (
        <div role="group" className="flex flex-col gap-2 rounded-md bg-danger-soft px-3 py-3">
          <p className="text-sm text-ink">{he.admin.removeConfirm(member.name)}</p>
          <Actions
            doLabel={he.admin.removeDo}
            loadingLabel={he.admin.removing}
            pending={pending === "remove"}
            disabled={busy && pending !== "remove"}
            retry={!!error}
            onDo={() => actions.onRemove(team.teamId, member.uid)}
            onCancel={() => start("idle")}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </li>
  );
}

function Actions(props: {
  doLabel: string;
  loadingLabel: string;
  pending: boolean;
  disabled: boolean;
  retry: boolean;
  onDo: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        loading={props.pending}
        loadingLabel={props.loadingLabel}
        disabled={props.disabled}
        onClick={props.onDo}
      >
        {props.retry ? he.common.retry : props.doLabel}
      </Button>
      <Button variant="ghost" disabled={props.pending} onClick={props.onCancel}>
        {he.admin.cancel}
      </Button>
    </div>
  );
}

/** Seat count for the rooms table: "3/4", quiet unless full. */
export function SeatCount({ n }: { n: number }) {
  const full = n >= MAX_TEAM_SIZE_UI;
  return (
    <bdi dir="ltr" className={cx("tabular-nums", full ? "font-semibold text-ink" : "text-muted")}>
      {he.team.seats(n)}
    </bdi>
  );
}
