"use client";

import { he } from "@/i18n/he";
import { useAuth, useBrief, useMyTeam, useProject } from "@/lib/hooks";
import { BriefMessage, BriefPage } from "@/components/brief/BriefPage";

/**
 * /brief: the team's customer brief. Thin screen: hooks in, props out. Admins and students
 * without a team get the same treatment as /chat (the flow gate sends the latter to /team).
 */
export function BriefScreen() {
  const { user } = useAuth();
  const { status: teamStatus, team } = useMyTeam();
  const projectId = team?.projectId ?? "";
  const { status: projectStatus, project } = useProject(team?.projectId);
  const brief = useBrief(projectId, project?.brief ?? null);
  const reload = () => window.location.reload();

  if (user && user.role !== "student") {
    return (
      <BriefMessage
        title={he.brief.adminTitle}
        body={he.brief.adminBody}
        href="/admin"
        cta={he.home.adminCta}
      />
    );
  }
  if (teamStatus === "ready" && !team) {
    return (
      <BriefMessage
        title={he.chat.noTeamTitle}
        body={he.brief.noTeamBody}
        href="/team"
        cta={he.home.noTeamCta}
      />
    );
  }

  const loading =
    teamStatus === "loading" || projectStatus === "loading" || brief.status === "loading";
  const failed = teamStatus === "error" || projectStatus === "error" || brief.status === "error";
  return (
    <BriefPage
      status={failed ? "error" : loading ? "loading" : "ready"}
      brief={brief.brief}
      based={project?.brief?.qualifies === true}
      myUid={user?.uid ?? null}
      projectId={projectId}
      onSave={brief.save}
      // A failed brief request retries in place; a failed team/project listener needs a reload.
      onRetry={brief.status === "error" && projectStatus !== "error" ? brief.refresh : reload}
    />
  );
}
