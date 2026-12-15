"use client";

import Link from "next/link";
import { CircleAlert, KeyRound } from "lucide-react";
import { he } from "@/i18n/he";
import type { ActiveWorkshop, LoadStatus, Team } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { LeaveRoom } from "@/components/team/LeaveRoom";
import { RoomPasswordControl } from "@/components/team/RoomPasswordControl";
import { Fact, SettingsSection } from "./SettingsSection";

export interface WorkshopTeamSectionProps {
  workshop: ActiveWorkshop | null;
  team: Team | null;
  status: LoadStatus;
  myUid: string | null;
  onRetry?: () => void;
  /** "Change room password": null = saved, or the Hebrew error. Hidden when absent. */
  onSetPassword?: (password: string) => Promise<string | null>;
  /** "Leave room": null = out, or the Hebrew error. Hidden when absent. */
  onLeave?: () => Promise<string | null>;
}

/** Settings: the active workshop, the room (password status + change, members) and leave. */
export function WorkshopTeamSection(props: WorkshopTeamSectionProps) {
  const { workshop, team, status, myUid, onRetry, onSetPassword, onLeave } = props;
  return (
    <SettingsSection title={he.settings.workshopTitle}>
      {/* DISABLED (docs/DISABLED-FEATURES.md): with no workshop this showed
          <Empty text={he.settings.noWorkshop} href="/join" cta={he.settings.noWorkshopCta} />.
          The server now sets the default workshop on sign-in, so "none" only means "not yet". */}
      {!workshop || status === "loading" ? (
        <LoadingRegion label={he.common.loading} className="flex flex-col gap-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-10 w-56" />
        </LoadingRegion>
      ) : status === "error" ? (
        <ErrorState compact title={he.settings.teamError} onRetry={onRetry} />
      ) : (
        <dl className="flex flex-col gap-4">
          <Fact label={he.settings.workshopLabel}>
            <span dir={textDir(workshop.name)}>{workshop.name}</span>
          </Fact>
          {!team ? (
            <Empty text={he.settings.noTeam} href="/team" cta={he.settings.noTeamCta} />
          ) : (
            <>
              <Fact label={he.settings.teamLabel}>
                <span dir={textDir(team.name)} className="font-semibold">
                  {team.name}
                </span>
              </Fact>
              <Fact label={he.settings.passwordLabel}>
                <div className="flex flex-col gap-2">
                  <p
                    className={cx(
                      "flex items-start gap-2 text-sm",
                      team.passwordSet ? "text-muted" : "font-medium text-stage-define-ink",
                    )}
                  >
                    {team.passwordSet ? (
                      <KeyRound aria-hidden className="mt-0.5 size-4 shrink-0 rtl:-scale-x-100" />
                    ) : (
                      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                    )}
                    {team.passwordSet ? he.settings.passwordIsSet : he.settings.passwordNotSet}
                  </p>
                  {onSetPassword && (
                    <RoomPasswordControl first={!team.passwordSet} onSave={onSetPassword} />
                  )}
                </div>
              </Fact>
              <Fact label={he.settings.membersLabel}>
                <ul className="flex flex-col gap-2">
                  {team.members.map((m) => (
                    <li key={m.uid} className="flex items-center gap-2">
                      <Avatar name={m.name} src={m.photoURL} seed={m.uid} size="sm" />
                      <bdi className="min-w-0 truncate">{m.name}</bdi>
                      {m.uid === myUid && (
                        <span className="text-xs text-faint">({he.team.me})</span>
                      )}
                    </li>
                  ))}
                </ul>
              </Fact>
            </>
          )}
          {team && onLeave && (
            <div className="border-t border-line pt-3">
              <LeaveRoom onLeave={onLeave} />
            </div>
          )}
        </dl>
      )}
    </SettingsSection>
  );
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-muted">{text}</p>
      <Link href={href} className={buttonClasses("secondary")}>
        {cta}
      </Link>
    </div>
  );
}
