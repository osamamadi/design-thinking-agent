"use client";

import { useId, useState } from "react";
import { ArrowLeftRight, UserMinus } from "lucide-react";
import { he } from "@/i18n/he";
import type { AdminTeamRow } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { BigButton } from "../BigButton";

const MAX = 4;

/** Same shape as the real MemberActionsProps (components/admin/RoomMembers.tsx). */
export interface MemberActions {
  pending: { uid: string; kind: "move" | "remove" } | null;
  error: { uid: string; message: string } | null;
  onMove: (teamId: string, uid: string, toTeamId: string) => void;
  onRemove: (teamId: string, uid: string) => void;
  onReset?: () => void;
}

/**
 * "Move and remove": the room's members as big rows. Each has move / remove; both open an
 * inline strip under the member (never a modal). Move: a room list where full rooms are
 * disabled, then a confirm sentence. Remove: a danger-tinted strip with the consequence.
 */
export function MemberPanel({
  team,
  teams,
  actions,
}: {
  team: AdminTeamRow;
  teams: AdminTeamRow[];
  actions: MemberActions;
}) {
  const others = teams.filter((t) => t.teamId !== team.teamId);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{he.admin.membersOf(team.name)}</p>
      {team.members.length === 0 ? (
        <p className="text-base text-muted">{he.admin.emptyRoomNote}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {team.members.map((m) => (
            <Member key={m.uid} team={team} member={m} others={others} actions={actions} />
          ))}
        </ul>
      )}
    </div>
  );
}

type Mode = "idle" | "move" | "remove";

function Member(props: {
  team: AdminTeamRow;
  member: { uid: string; name: string };
  others: AdminTeamRow[];
  actions: MemberActions;
}) {
  const { team, member, others, actions } = props;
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
    <li className="flex flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex min-w-44 flex-1 items-center gap-3">
          <Avatar name={member.name} seed={member.uid} size="md" />
          <bdi className="min-w-0 text-lg font-semibold text-ink break-anywhere">{member.name}</bdi>
        </span>
        {mode === "idle" && (
          <span className="flex gap-1">
            <SmallAction disabled={busy} onClick={() => start("move")}>
              <ArrowLeftRight aria-hidden className="size-5" />
              {he.admin.move}
            </SmallAction>
            <SmallAction disabled={busy} danger onClick={() => start("remove")}>
              <UserMinus aria-hidden className="size-5 rtl:-scale-x-100" />
              {he.admin.remove}
            </SmallAction>
          </span>
        )}
      </div>

      {mode === "move" && (
        <div
          role="group"
          aria-labelledby={`${id}-move`}
          className="flex flex-col gap-3 rounded-md bg-surface-2 p-4"
        >
          <label
            id={`${id}-move`}
            htmlFor={`${id}-to`}
            className="text-base font-semibold text-ink"
          >
            {he.admin.moveToFor(member.name)}
          </label>
          {others.length === 0 ? (
            <p className="text-base text-muted">{he.admin.noOtherRooms}</p>
          ) : (
            <select
              id={`${id}-to`}
              value={target}
              disabled={pending !== null}
              onChange={(e) => setTarget(e.target.value)}
              className="rd-field max-w-md bg-surface"
            >
              <option value="" disabled>
                {he.admin.pickRoom}
              </option>
              {others.map((t) => {
                const free = MAX - t.members.length;
                return (
                  <option key={t.teamId} value={t.teamId} disabled={free <= 0}>
                    {he.admin.roomOption(t.name, he.admin.freeSeats(free))}
                  </option>
                );
              })}
            </select>
          )}
          {targetTeam && (
            <p className="text-base text-ink">
              {he.admin.moveConfirm(member.name, targetTeam.name)}
            </p>
          )}
          <Confirm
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
        <div role="group" className="flex flex-col gap-3 rounded-md bg-danger-soft p-4">
          <p className="text-base text-ink">{he.admin.removeConfirm(member.name)}</p>
          <Confirm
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
        <p role="alert" className="text-base text-danger">
          {error}
        </p>
      )}
    </li>
  );
}

function SmallAction(props: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      className={cx(
        "inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-base font-medium disabled:opacity-55",
        props.danger ? "text-danger hover:bg-danger-soft" : "text-ink hover:bg-surface-2",
      )}
    >
      {props.children}
    </button>
  );
}

/** Do it / cancel. After a failed try the first button says "try again". */
export function Confirm(props: {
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
      <BigButton
        loading={props.pending}
        loadingLabel={props.loadingLabel}
        disabled={props.disabled}
        onClick={props.onDo}
      >
        {props.retry ? he.common.retry : props.doLabel}
      </BigButton>
      <BigButton variant="ghost" disabled={props.pending} onClick={props.onCancel}>
        {he.admin.cancel}
      </BigButton>
    </div>
  );
}
