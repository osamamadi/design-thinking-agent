"use client";

// Saving the team's wireframe edits through POST /api/wireframe (docs/must-list-contract.md).
// The new version arrives through the project listener (useProject); this hook only sends.
import { useCallback, useRef, useState } from "react";
import type { UseWireframeActionsResult, WireframeSaveResult } from "@/lib/types";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { postWireframe } from "@/lib/wireframe/client";
import { useFirebaseUser } from "./auth";

/**
 * One save at a time; never throws (network errors resolve with `{ ok: false, code: "unknown" }`).
 * A `conflict` result carries the newer version in `latest`, so the editor can keep its edits.
 */
export function useWireframeActions(projectId: string | undefined): UseWireframeActionsResult {
  const user = useFirebaseUser();
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const saveWireframe = useCallback(
    async (baseWireframeId: string | null, spec: WireframeSpec): Promise<WireframeSaveResult> => {
      if (!projectId) return { ok: false, code: "invalid_request" };
      if (!user) return { ok: false, code: "unauthorized" };
      if (inFlight.current) return { ok: false, code: "unknown" };
      inFlight.current = true;
      setSaving(true);
      try {
        return await postWireframe({ projectId, baseWireframeId, spec }, () => user.getIdToken());
      } catch (cause) {
        console.error("[useWireframeActions] save failed", cause);
        return { ok: false, code: "unknown" };
      } finally {
        inFlight.current = false;
        setSaving(false);
      }
    },
    [projectId, user],
  );

  return { saving, saveWireframe };
}
