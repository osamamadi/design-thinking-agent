"use client";

import { useCallback, useEffect } from "react";
import { he } from "@/i18n/he";
import { useAuth, useFlowActions, useMyTeam } from "@/lib/hooks";
import { Avatar } from "@/components/ui/Avatar";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/shell/TopBar";
import { longDate } from "@/components/shell/dates";
import { ConsentControl } from "@/components/settings/ConsentControl";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { WorkshopTeamSection } from "@/components/settings/WorkshopTeamSection";
import { passwordSaveText } from "@/components/team/team-errors";

export function SettingsScreen() {
  const { user } = useAuth();
  const { status: teamStatus, team } = useMyTeam();
  const { saveConsent, setRoomPassword, leaveTeam } = useFlowActions();
  const student = user?.role === "student";
  const save = useCallback(
    async (agreed: boolean) => (await saveConsent(agreed)).ok,
    [saveConsent],
  );
  const setPassword = async (password: string) => passwordSaveText(await setRoomPassword(password));
  // Out: the team listener empties and the flow gate sends the student to /team.
  const leave = async () => {
    const result = await leaveTeam();
    return result.ok || result.code === "not_in_team" ? null : he.team.leaveError;
  };

  // /settings#consent from the user menu: the page is hidden until the gate opens (for students
  // that waits for the team listener), so the browser's own jump to the anchor can miss.
  const visible = !!user && (!student || teamStatus !== "loading");
  useEffect(() => {
    if (!visible || window.location.hash !== "#consent") return;
    const el = document.getElementById("consent");
    el?.scrollIntoView({ block: "start" });
    el?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [visible]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopBar title={he.settings.title} className="lg:hidden" />
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pb-16 pt-8 sm:px-8 lg:pt-14">
          <h1 className="text-3xl font-bold tracking-tight text-ink">{he.settings.title}</h1>
          {!user ? (
            <LoadingRegion label={he.common.loading} className="flex flex-col gap-4">
              <Skeleton className="h-14 w-64" />
              <Skeleton className="h-24" />
            </LoadingRegion>
          ) : (
            <div className="flex flex-col gap-8">
              <SettingsSection title={he.settings.accountTitle}>
                <div className="flex items-center gap-4">
                  <Avatar name={user.displayName} src={user.photoURL} seed={user.uid} size="lg" />
                  <div className="flex min-w-0 flex-col">
                    <p dir="auto" className="truncate text-start text-lg font-semibold text-ink">
                      {user.displayName}
                    </p>
                    <p dir="ltr" className="truncate text-end text-sm text-muted">
                      {user.email}
                    </p>
                    <p className="text-sm text-faint">{he.roles[user.role]}</p>
                  </div>
                </div>
              </SettingsSection>
              {student && (
                <>
                  <WorkshopTeamSection
                    workshop={user.activeWorkshop}
                    team={team}
                    status={teamStatus}
                    myUid={user.uid}
                    onRetry={() => window.location.reload()}
                    onSetPassword={setPassword}
                    onLeave={leave}
                  />
                  <ConsentControl
                    consent={user.researchConsent}
                    onSave={save}
                    formatDate={longDate}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
