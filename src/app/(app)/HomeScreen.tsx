"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { he } from "@/i18n/he";
import type { LoadStatus } from "@/lib/types";
import { useAuth, useMyTeam, useProject } from "@/lib/hooks";
import { page } from "@/components/motion";
import { TopBar } from "@/components/shell/TopBar";
import { Greeting } from "@/components/home/Greeting";
import { ProgressSummary } from "@/components/home/ProgressSummary";
import { TeamProjectCard } from "@/components/home/TeamProjectCard";
import { InviteNote } from "@/components/team/InviteNote";

/**
 * Nobody stays on `/`: an admin is replaced to /admin, a student to /chat (AppFrame only renders
 * this page for a student whose flow step is "ready", i.e. who has a team; docs/simplify-contract.md).
 */
export function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const admin = user?.role === "admin";
  // DISABLED (docs/DISABLED-FEATURES.md): the student home (<StudentHome />) is not shown any
  // more; set `student` back to `!!user && !admin` and drop the /chat redirect to bring it back.
  const student = false;

  useEffect(() => {
    if (!user) return;
    router.replace(admin ? "/admin" : "/chat");
  }, [user, admin, router]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopBar className="lg:hidden" />
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <motion.div
          variants={page}
          initial="hidden"
          animate="show"
          className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-12 pt-8 sm:px-8 lg:pt-14"
        >
          <Greeting name={user?.displayName ?? null} loading={!student} sub={he.home.sub} />
          {student && <StudentHome />}
        </motion.div>
      </div>
    </div>
  );
}

function StudentHome() {
  const { user } = useAuth();
  const { status: teamStatus, team } = useMyTeam();
  const { status: projectStatus, project } = useProject(team?.projectId);
  const reload = () => window.location.reload();
  // No team = nothing more to load; otherwise wait for the project too.
  const status: LoadStatus = teamStatus !== "ready" ? teamStatus : !team ? "ready" : projectStatus;

  return (
    <>
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_15rem] md:items-start">
        <TeamProjectCard
          team={team}
          project={project}
          status={status}
          myUid={user?.uid ?? null}
          onRetry={reload}
        />
        {team && status === "ready" && (
          <InviteNote team={team} className="mx-auto w-full max-w-64 md:mt-4" />
        )}
      </div>
      <ProgressSummary user={user} project={project} status={status} onRetry={reload} />
    </>
  );
}
