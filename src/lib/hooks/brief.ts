"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchBrief, postBrief } from "@/lib/brief/client";
import type {
  Brief,
  BriefPointer,
  BriefSaveInput,
  BriefSaveResult,
  UseBriefResult,
} from "@/lib/types";
import { useFirebaseUser } from "./auth";

interface Loaded {
  projectId: string;
  /** The pointer version this result was loaded for ("" = no pointer). */
  versionId: string;
  status: "ready" | "error";
  brief: Brief | null;
}

/**
 * The team's project brief through GET /api/brief (the text is server-only; members read it via
 * the server). It loads again whenever `pointer.versionId` changes, so a teammate's save (seen by
 * the project listener) shows up here; while that reload runs, the last brief stays visible.
 * `save` posts a new version and never throws; on success (or a conflict) `brief` becomes the
 * latest saved version right away.
 */
export function useBrief(projectId: string, pointer: BriefPointer | null): UseBriefResult {
  const user = useFirebaseUser();
  const versionId = pointer?.versionId ?? "";
  const [state, setState] = useState<Loaded | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!user || !projectId) return;
    let active = true;
    void fetchBrief(projectId, () => user.getIdToken()).then((result) => {
      if (!active) return;
      setState((previous) => {
        if (result.ok) return { projectId, versionId, status: "ready", brief: result.brief };
        // A failed reload keeps what was shown; only a first load turns into an error.
        return previous?.projectId === projectId && previous.status === "ready"
          ? previous
          : { projectId, versionId, status: "error", brief: null };
      });
    });
    return () => {
      active = false;
    };
  }, [projectId, versionId, user, reload]);

  const refresh = useCallback(() => setReload((n) => n + 1), []);

  const save = useCallback(
    async (input: BriefSaveInput): Promise<BriefSaveResult> => {
      if (!user) return { ok: false, code: "unauthorized" };
      let result: BriefSaveResult;
      try {
        result = await postBrief(projectId, input, () => user.getIdToken());
      } catch (cause) {
        console.error("[useBrief] save failed", cause);
        return { ok: false, code: "unknown" };
      }
      const saved = result.ok ? result.brief : result.code === "conflict" ? result.current : null;
      if (saved) {
        setState({ projectId, versionId: saved.versionId, status: "ready", brief: saved });
      }
      return result;
    },
    [projectId, user],
  );

  if (!user || !projectId || state?.projectId !== projectId) {
    return { status: "loading", brief: null, refresh, save };
  }
  return { status: state.status, brief: state.brief, refresh, save };
}
