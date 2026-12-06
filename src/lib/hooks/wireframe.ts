// STUB (Team Lead, docs/must-list-contract.md). Track B replaces this file with the real hook
// (POST /api/wireframe). Until then it refuses to save.
import type { UseWireframeActionsResult } from "@/lib/types";

export function useWireframeActions(projectId: string | undefined): UseWireframeActionsResult {
  void projectId;
  return {
    saving: false,
    saveWireframe: async () => ({ ok: false, code: "unknown" }),
  };
}
