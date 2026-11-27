"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { he } from "@/i18n/he";
import { MAX_TEAM_SIZE_UI } from "@/components/team/limits";
import type { Team } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { Popover } from "@/components/ui/Popover";
import { Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { LeaveRoom } from "@/components/team/LeaveRoom";
import { MemberStack } from "@/components/team/MemberStack";
import { RoomPasswordControl } from "@/components/team/RoomPasswordControl";

export interface TeamBadgeProps {
  team: Team | null;
  loading?: boolean;
  myUid: string | null;
  /** "Leave room" (POST /api/team leave): null = out, or the Hebrew error. Hidden when absent. */
  onLeave?: () => Promise<string | null>;
  /** "Change room password" (POST /api/team set_password): null = saved, or the Hebrew error. */
  onSetPassword?: (password: string) => Promise<string | null>;
}

/**
 * Chat header identity: overlapping avatars + team name. Opens a panel with every member's name,
 * how teammates join, "change room password" and "leave room" (works on touch, unlike hover
 * tooltips). No password or code is ever shown here. Anchored to the header bar.
 */
export function TeamBadge({ team, loading, myUid, onLeave, onSetPassword }: TeamBadgeProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  if (loading || !team) {
    return (
      <span className="flex items-center gap-2" aria-hidden>
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </span>
    );
  }
  const full = team.members.length >= MAX_TEAM_SIZE_UI;
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      labelledBy={titleId}
      anchor="container"
      padded={false}
      rootClassName="min-w-0"
      // The password form can make the panel tall on a phone: it scrolls inside.
      className="scrollbar-thin max-h-[calc(100dvh-7rem)] overflow-y-auto"
      trigger={(p) => (
        <button
          type="button"
          {...p}
          aria-label={he.team.membersButton(team.name, team.members.length)}
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-md px-1.5 hover:bg-surface-2 aria-expanded:bg-surface-2"
        >
          <MemberStack members={team.members} max={3} />
          <span
            dir={textDir(team.name)}
            className="min-w-0 truncate text-start text-sm font-semibold text-ink"
          >
            {team.name}
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-faint" />
        </button>
      )}
    >
      <div className="flex flex-col gap-1 border-b border-line px-4 pb-3 pt-3">
        <p id={titleId} className="text-xs font-medium text-muted">
          {he.team.membersTitle}
        </p>
        <p
          dir={textDir(team.name)}
          className="text-start text-base font-semibold text-ink break-anywhere"
        >
          {team.name}
        </p>
      </div>
      <ul className="flex flex-col gap-1 px-2 py-2">
        {team.members.map((m) => (
          <li key={m.uid} className="flex min-h-11 items-center gap-3 rounded-sm px-2">
            <Avatar name={m.name} src={m.photoURL} seed={m.uid} size="sm" />
            <bdi className="min-w-0 truncate text-sm text-ink">{m.name}</bdi>
            {m.uid === myUid && <span className="text-xs text-faint">({he.team.me})</span>}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-1 border-t border-line px-4 py-3">
        <p className="text-xs text-muted">
          {!team.passwordSet
            ? he.team.noPasswordNote
            : full
              ? he.team.fullNote
              : he.team.inviteNote}
        </p>
        {onSetPassword && <RoomPasswordControl first={!team.passwordSet} onSave={onSetPassword} />}
      </div>
      {onLeave && (
        <div className="border-t border-line px-4 py-2">
          <LeaveRoom onLeave={onLeave} />
        </div>
      )}
    </Popover>
  );
}
