"use client";

import { useEffect, useState } from "react";
import { subscribeMyTeams, subscribeProject } from "@/lib/data/client";
import { teamInDefaultWorkshop } from "@/lib/flow/default-workshop";
import type { LoadStatus, Project, Team, UseProjectResult, UseTeamResult } from "@/lib/types";
import { useFirebaseUser } from "./auth";

interface Keyed<T> {
  key: string;
  status: LoadStatus;
  data: T;
}

/**
 * Live team of the signed-in student in the default workshop (`null` = none yet).
 * Listens to `teams where memberIds array-contains uid` and picks the DEFAULT workshop's team, so
 * a leftover room in an old test workshop is never picked (docs/simplify-contract.md, Track A).
 */
export function useMyTeam(): UseTeamResult {
  const uid = useFirebaseUser()?.uid ?? null;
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
  return { status: state.status, team: teamInDefaultWorkshop(state.data) };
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
