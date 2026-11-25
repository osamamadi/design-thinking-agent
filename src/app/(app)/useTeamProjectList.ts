"use client";

// TEMPORARY (phase 3, agent A): adapts the team's single project to the old list-shaped shell
// and home props so they keep compiling. Agent C replaces the shell/home with the team UI and
// deletes this file.
import { useMyTeam, useProject } from "@/lib/hooks";
import type { LoadStatus, Project } from "@/lib/types";

export function useTeamProjectList(): { status: LoadStatus; projects: Project[] } {
  const { status: teamStatus, team } = useMyTeam();
  const { status: projectStatus, project } = useProject(team?.projectId);
  if (teamStatus !== "ready") return { status: teamStatus, projects: [] };
  if (!team) return { status: "ready", projects: [] };
  return { status: projectStatus, projects: project ? [project] : [] };
}
