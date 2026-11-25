"use client";

import { useEffect, useState } from "react";
import { subscribeMyTeams, subscribeProject } from "@/lib/data/client";
import type { LoadStatus, Project, Team, UseProjectResult, UseTeamResult } from "@/lib/types";
import { useAuth, useFirebaseUser } from "./auth";

interface Keyed<T> {
  key: string;
  status: LoadStatus;
  data: T;
}

/**
 * Live team of the signed-in student in their active workshop (`null` = none yet).
 * Listens to `teams where memberIds array-contains uid` and picks the active workshop's team.
 */
export function useMyTeam(): UseTeamResult {
  const uid = useFirebaseUser()?.uid ?? null;
  const workshopId = useAuth().user?.activeWorkshop?.id ?? null;
  const [state, setState] = useState<Keyed<Team[]> | null>(null);

  useEffect(() => {
    if (!uid) return;
    return subscribeMyTeams(
      uid,
      (data) => setState({ key: uid, status: "ready", data }),
      (error) => {
        console.error("[useMyTeam] listener failed", error);
        setState({ key: uid, status: "error", data: [] });
      },
    );
  }, [uid]);

  if (!uid || state?.key !== uid) return { status: "loading", team: null };
  const team = workshopId ? (state.data.find((t) => t.workshopId === workshopId) ?? null) : null;
  return { status: state.status, team };
}

/** Live project doc (`null` while loading, or when it does not exist / is not readable). */
export function useProject(projectId: string | null | undefined): UseProjectResult {
  const uid = useFirebaseUser()?.uid ?? null;
  const key = uid && projectId ? `${uid}/${projectId}` : null;
  const [state, setState] = useState<Keyed<Project | null> | null>(null);

  useEffect(() => {
    if (!projectId || !key) return;
    return subscribeProject(
      { projectId },
      (data) => setState({ key, status: "ready", data }),
      (error) => {
        console.error("[useProject] listener failed", error);
        setState({ key, status: "error", data: null });
      },
    );
  }, [projectId, key]);

  if (!key || state?.key !== key) return { status: "loading", project: null };
  return { status: state.status, project: state.data };
}
