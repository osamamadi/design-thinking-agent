"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Minus } from "lucide-react";
import { he } from "@/i18n/he";
import type { AdminTeamRow } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { Ago, StageTag } from "./bits";
import { RoomMembers, SeatCount, type MemberActionsProps } from "./RoomMembers";

export interface TeamsTableProps {
  /** Already sorted by the server (latest activity first). */
  teams: AdminTeamRow[];
  /** Move / remove members. Without it the rows have no manage control. */
  memberActions?: MemberActionsProps;
}

const href = (t: AdminTeamRow) => `/admin/teams/${t.teamId}`;

/**
 * md+: a real table (the row is one link target via the team name's stretched hit area; the
 * manage toggle sits above it). Below md: the same rows stacked in one sheet. "Move and remove"
 * opens the room's members right under its row.
 */
export function TeamsTable({ teams, memberActions }: TeamsTableProps) {
  const c = he.admin.teamCols;
  const [openId, setOpenId] = useState<string | null>(null);
  const toggle = (t: AdminTeamRow) =>
    memberActions && (
      <ManageToggle
        open={openId === t.teamId}
        controls={`members-${t.teamId}`}
        onClick={() => setOpenId(openId === t.teamId ? null : t.teamId)}
      />
    );
  const members = (t: AdminTeamRow) =>
    memberActions &&
    openId === t.teamId && (
      <div id={`members-${t.teamId}`}>
        <RoomMembers team={t} teams={teams} actions={memberActions} />
      </div>
    );

  return (
    <div className="rounded-lg border border-line bg-surface shadow-1">
      <table className="hidden w-full text-start text-sm md:table">
        <caption className="sr-only">{he.admin.teamsLabel}</caption>
        <thead>
          <tr className="border-b border-line text-xs text-faint">
            <th scope="col" className="px-4 py-2.5 text-start font-normal">
              {c.team}
            </th>
            <th scope="col" className="px-3 py-2.5 text-start font-normal">
              {c.code}
            </th>
            <th scope="col" className="px-3 py-2.5 text-start font-normal">
              {c.stage}
            </th>
            <th scope="col" className="px-3 py-2.5 text-end font-normal">
              {c.messages}
            </th>
            <th scope="col" className="px-3 py-2.5 text-end font-normal">
              {c.shortcuts}
            </th>
            <th scope="col" className="px-3 py-2.5 text-start font-normal">
              {c.activity}
            </th>
            <th scope="col" className="px-4 py-2.5 text-start font-normal">
              {c.persona}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {teams.map((t) => (
            <Fragment key={t.teamId}>
              <tr className="relative align-top transition-colors hover:bg-paper/60">
                <td className="max-w-72 px-4 py-3.5">
                  <Link
                    href={href(t)}
                    className="font-semibold text-ink underline-offset-4 after:absolute after:inset-0 hover:underline"
                  >
                    <span dir={textDir(t.name)} className="break-anywhere">
                      {t.name}
                    </span>
                  </Link>
                  <Members names={t.memberNames} />
                  {toggle(t)}
                </td>
                <td className="px-3 py-3.5">
                  <RoomCode team={t} />
                </td>
                <td className="px-3 py-3.5">
                  <StageTag stage={t.stage} />
                </td>
                <td className="px-3 py-3.5 text-end text-base tabular-nums text-ink">
                  {t.messageCount}
                </td>
                <td className="px-3 py-3.5 text-end tabular-nums">
                  <Shortcuts n={t.shortcutRequests} />
                </td>
                <td className="px-3 py-3.5 text-muted">
                  <Ago ms={t.lastActivityAt} />
                </td>
                <td className="px-4 py-3.5">
                  <Persona saved={t.hasPersona} />
                </td>
              </tr>
              {openId === t.teamId && memberActions && (
                <tr className="bg-paper/60">
                  <td colSpan={7} className="px-4 pb-4 pt-1">
                    {members(t)}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>

      <ul aria-label={he.admin.teamsLabel} className="divide-y divide-line md:hidden">
        {teams.map((t) => (
          <li key={t.teamId} className="flex flex-col gap-3 px-4 py-4">
            <div className="relative flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={href(t)}
                    className="font-semibold text-ink after:absolute after:inset-0"
                  >
                    <span dir={textDir(t.name)} className="break-anywhere">
                      {t.name}
                    </span>
                  </Link>
                  <Members names={t.memberNames} />
                </div>
                <Ago ms={t.lastActivityAt} className="shrink-0 text-xs text-faint" />
              </div>
              <StageTag stage={t.stage} />
              <dl className="grid grid-cols-2 gap-2 text-sm min-[420px]:grid-cols-4">
                <Fact label={c.code}>
                  <RoomCode team={t} />
                </Fact>
                <Fact label={c.messages}>
                  <span className="tabular-nums text-ink">{t.messageCount}</span>
                </Fact>
                <Fact label={c.shortcuts}>
                  <Shortcuts n={t.shortcutRequests} />
                </Fact>
                <Fact label={c.persona}>
                  <Persona saved={t.hasPersona} />
                </Fact>
              </dl>
            </div>
            {toggle(t)}
            {members(t)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ManageToggle(props: { open: boolean; controls: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-controls={props.controls}
      onClick={props.onClick}
      className="relative z-10 -ms-2 mt-1 inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary-ink hover:bg-primary-soft"
    >
      {props.open ? he.admin.hideMembers : he.admin.manageMembers}
      <ChevronDown
        aria-hidden
        className={cx("size-4 motion-safe:transition-transform", props.open && "rotate-180")}
      />
    </button>
  );
}

/** The 4-digit room code (selectable, LTR) over the seat count. */
function RoomCode({ team }: { team: AdminTeamRow }) {
  return (
    <span className="relative z-10 inline-flex flex-col gap-0.5">
      <span
        dir="ltr"
        aria-label={`${he.admin.roomCode}: ${team.teamCode.split("").join(" ")}`}
        className="select-all text-base font-bold tabular-nums tracking-[0.15em] text-ink"
      >
        {team.teamCode}
      </span>
      <span className="text-xs">
        <SeatCount n={team.members.length} />
      </span>
    </span>
  );
}

function Members({ names }: { names: string[] }) {
  if (names.length === 0) return <p className="mt-1 text-sm text-faint">{he.admin.noMembers}</p>;
  return (
    <ul
      aria-label={he.admin.teamCols.members}
      className="mt-1 flex flex-wrap gap-x-1 text-sm text-muted"
    >
      {names.map((n, i) => (
        <li key={`${n}-${i}`} className="break-anywhere">
          <bdi>{n}</bdi>
          {i < names.length - 1 && ","}
        </li>
      ))}
    </ul>
  );
}

/** Shortcut requests are a signal worth noticing: non-zero gets the define (orange) ink. */
function Shortcuts({ n }: { n: number }) {
  return (
    <span
      className={cx("tabular-nums", n > 0 ? "font-semibold text-stage-define-ink" : "text-faint")}
    >
      {n}
    </span>
  );
}

function Persona({ saved }: { saved: boolean }) {
  return saved ? (
    <span className="inline-flex items-center gap-1 text-stage-empathy-ink">
      <Check aria-hidden className="size-4" />
      {he.admin.personaYes}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-faint">
      <Minus aria-hidden className="size-4" />
      {he.admin.personaNo}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-faint">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
