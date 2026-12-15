"use client";

import { he } from "@/i18n/he";
import type { Artifacts, Brief } from "@/lib/types";
import { ArtifactsBoard } from "@/components/artifacts/ArtifactsBoard";
import { useArtifactUpdates } from "@/components/artifacts/useArtifactUpdates";
import { BriefPanelSection } from "@/components/brief/BriefPanelSection";
import { briefQualifies } from "@/components/brief/draft";

/** The project brief is hidden for now (docs/simplify-contract.md, Track A). */
const BRIEF_SHOWN: boolean = false;

/**
 * The team's saved work as the admin sees it: the brief (read-only, no edit link), then the same
 * read-only board the team has in its chat, wider. Sections changed by the 30-second refresh get
 * the same "updated" mark.
 */
export function TeamWork({ artifacts, brief }: { artifacts: Artifacts; brief: Brief | null }) {
  const { updated } = useArtifactUpdates(artifacts);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <p className="text-xs text-faint">{he.artifacts.adminHint}</p>
      {/* DISABLED (docs/DISABLED-FEATURES.md): the brief is hidden; set BRIEF_SHOWN to true. */}
      {BRIEF_SHOWN && (
        <div className="border-b border-line pb-7">
          <BriefPanelSection status="ready" brief={brief} based={briefQualifies(brief)} />
        </div>
      )}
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
