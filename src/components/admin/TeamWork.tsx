"use client";

import { he } from "@/i18n/he";
import type { Artifacts } from "@/lib/types";
import { ArtifactsBoard } from "@/components/artifacts/ArtifactsBoard";
import { useArtifactUpdates } from "@/components/artifacts/useArtifactUpdates";

/**
 * The team's saved work as the admin sees it: the same read-only board the team has in its
 * chat, wider. Sections changed by the 30-second refresh get the same "updated" mark.
 */
export function TeamWork({ artifacts }: { artifacts: Artifacts }) {
  const { updated } = useArtifactUpdates(artifacts);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <p className="text-xs text-faint">{he.artifacts.adminHint}</p>
      <ArtifactsBoard
        status="ready"
        artifacts={artifacts}
        updated={updated}
        audience="admin"
        wide
      />
    </div>
  );
}
