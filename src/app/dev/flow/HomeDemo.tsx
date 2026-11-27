"use client";

import { useMemo, useState } from "react";
import type { LoadStatus, ResearchConsent } from "@/lib/types";
import { TeamProjectCard } from "@/components/home/TeamProjectCard";
import { AdminCard } from "@/components/home/AdminCard";
import { ConsentControl } from "@/components/settings/ConsentControl";
import { WorkshopTeamSection } from "@/components/settings/WorkshopTeamSection";
import { InviteNote } from "@/components/team/InviteNote";
import { longDate } from "@/components/shell/dates";
import { ME, MEMBERS, mockProject, mockTeam } from "./mocks";
import { useMockRoom, type MockRoomOptions } from "./room-actions";

const AGREED_AT = Date.UTC(2026, 10, 20, 9, 30);

export interface HomeDemoProps {
  status: LoadStatus;
  longNames: boolean;
  room: MockRoomOptions;
}

/** Home cards + settings sections on fake data (consent saves locally after a short wait). */
export function HomeDemo({ status, longNames, room }: HomeDemoProps) {
  const mock = useMockRoom(room);
  const team = useMemo(
    () => mockTeam(MEMBERS.slice(0, 3), longNames, mock.passwordSet),
    [longNames, mock.passwordSet],
  );
  const project = useMemo(() => mockProject(null), []);
  const [consent, setConsent] = useState<ResearchConsent | null>({ agreed: true, at: AGREED_AT });

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8 sm:px-8">
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_15rem] md:items-start">
        <TeamProjectCard team={team} project={project} status={status} myUid={ME} />
        <InviteNote team={team} className="mx-auto w-full max-w-64 md:mt-4" />
      </div>
      <TeamProjectCard team={null} project={null} status="ready" myUid={ME} />
      <AdminCard />
      <div className="flex max-w-2xl flex-col gap-8">
        <WorkshopTeamSection
          workshop={{ id: "w1", name: "סדנת חדשנות" }}
          team={team}
          status={status}
          myUid={ME}
          onSetPassword={mock.onSetPassword}
          onLeave={mock.onLeave}
        />
        <ConsentControl
          consent={consent}
          formatDate={longDate}
          onSave={async (agreed) => {
            await new Promise((r) => window.setTimeout(r, 900));
            setConsent({ agreed, at: AGREED_AT });
            return true;
          }}
        />
      </div>
    </div>
  );
}
