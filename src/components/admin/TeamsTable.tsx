"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { he } from "@/i18n/he";
import type { AdminTeamRow } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { RealDataLabel } from "@/components/brief/RealDataLabel";
import { Ago, PasswordStatus, StageTag } from "./bits";
import { RoomMembers, SeatCount, type MemberActionsProps } from "./RoomMembers";
import { RoomPasswordReset } from "./RoomPasswordReset";
import { Fact, Members, Persona, RowToggle, Shortcuts } from "./teams-cells";

export interface TeamsTableProps {
  /** Already sorted by the server (latest activity first). */
  teams: AdminTeamRow[];
  /** Move / remove members. Without it the rows have no manage control. */
  memberActions?: MemberActionsProps;
  /** Set / reset a room's password: null = saved, or the Hebrew error. Without it, no control. */
  onResetPassword?: (teamId: string, password: string) => Promise<string | null>;
}

type Panel = { teamId: string; kind: "members" | "password" } | null;

const href = (t: AdminTeamRow) => `/admin/teams/${t.teamId}`;

/**
 * md+: a real table (the row is one link target via the team name's stretched hit area; the
 * controls sit above it). Below md: the same rows stacked in one sheet. "Move and remove" and
 * "reset password" open right under their row, one panel at a time.
 */
export function TeamsTable({ teams, memberActions, onResetPassword }: TeamsTableProps) {
  const c = he.admin.teamCols;
  const [panel, setPanel] = useState<Panel>(null);
  const isOpen = (t: AdminTeamRow, kind: "members" | "password") =>
    panel?.teamId === t.teamId && panel.kind === kind;
  const flip = (t: AdminTeamRow, kind: "members" | "password") =>
    setPanel(isOpen(t, kind) ? null : { teamId: t.teamId, kind });

  const toggles = (t: AdminTeamRow) =>
    (memberActions || onResetPassword) && (
      <div className="-ms-2 mt-1 flex flex-wrap gap-x-1">
        {memberActions && (
          <RowToggle
            open={isOpen(t, "members")}
            controls={`panel-${t.teamId}`}
            onClick={() => flip(t, "members")}
            label={he.admin.manageMembers}
            openLabel={he.admin.hideMembers}
          />
        )}
        {onResetPassword && (
          <RowToggle
            open={isOpen(t, "password")}
            controls={`panel-${t.teamId}`}
            onClick={() => flip(t, "password")}
            label={t.passwordSet ? he.admin.resetPassword : he.admin.setPassword}
            openLabel={he.admin.hidePassword}
          />
        )}
      </div>
    );
  const panelFor = (t: AdminTeamRow) =>
    panel?.teamId === t.teamId && (
      <div id={`panel-${t.teamId}`}>
        {panel.kind === "members" && memberActions && (
          <RoomMembers team={t} teams={teams} actions={memberActions} />
        )}
        {panel.kind === "password" && onResetPassword && (
          <RoomPasswordReset
            teamId={t.teamId}
            teamName={t.name}
            onReset={onResetPassword}
            onClose={() => setPanel(null)}
          />
        )}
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
              {c.password}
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
            <th scope="col" className="px-3 py-2.5 text-start font-normal">
              {c.persona}
            </th>
            <th scope="col" className="px-4 py-2.5 text-start font-normal">
              {c.realData}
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
                  {toggles(t)}
                </td>
                <td className="px-3 py-3.5">
                  <RoomStatus team={t} />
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
                <td className="px-3 py-3.5">
                  <Persona saved={t.hasPersona} />
                </td>
                <td className="w-36 px-4 py-3.5">
                  <RealDataLabel based={t.basedOnRealData} />
                </td>
              </tr>
              {panel?.teamId === t.teamId && (
                <tr className="bg-paper/60">
                  <td colSpan={8} className="px-4 pb-4 pt-1">
                    {panelFor(t)}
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
                <Fact label={c.password}>
                  <RoomStatus team={t} />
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
                <Fact label={c.realData} className="col-span-full">
                  <RealDataLabel based={t.basedOnRealData} />
                </Fact>
              </dl>
            </div>
            {toggles(t)}
            {panelFor(t)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Password set / not set over the seat count. */
function RoomStatus({ team }: { team: AdminTeamRow }) {
  return (
    <span className="relative z-10 inline-flex flex-col gap-0.5">
      <PasswordStatus set={team.passwordSet} />
      <span className="text-xs">
        <SeatCount n={team.members.length} />
      </span>
    </span>
  );
}
