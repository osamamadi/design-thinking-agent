"use client";

import { useEffect, useState } from "react";
import type { Artifacts } from "@/lib/types";
import {
  changedKeys,
  versionMap,
  versionSignature,
  type ArtifactKey,
  type VersionMap,
} from "./logic";

/** How long a section keeps its "updated" mark. */
export const UPDATED_MS = 10_000;

export interface ArtifactUpdates {
  /** Sections that changed while mounted, for the next few seconds. */
  updated: ReadonlySet<ArtifactKey>;
  /** +1 for every batch of changes since mount (0 = nothing changed yet). Drives the unread dot. */
  changeCount: number;
}

interface Seen {
  sig: string;
  map: VersionMap;
}

/**
 * Notices artifact `version` bumps while the panel is mounted. The first artifacts that arrive are
 * the baseline (no pulse on first load). Derived during render, no refs.
 */
export function useArtifactUpdates(artifacts: Artifacts | null | undefined): ArtifactUpdates {
  const [seen, setSeen] = useState<Seen | null>(null);
  const [updated, setUpdated] = useState<ReadonlySet<ArtifactKey>>(() => new Set());
  const [changeCount, setChangeCount] = useState(0);

  if (artifacts) {
    const map = versionMap(artifacts);
    const sig = versionSignature(map);
    if (seen?.sig !== sig) {
      const changed = changedKeys(seen?.map ?? null, map);
      setSeen({ sig, map });
      if (changed.length) {
        setUpdated((u) => new Set([...u, ...changed]));
        setChangeCount((c) => c + 1);
      }
    }
  }

  useEffect(() => {
    if (!changeCount) return;
    const t = window.setTimeout(() => setUpdated(new Set()), UPDATED_MS);
    return () => window.clearTimeout(t);
  }, [changeCount]);

  return { updated, changeCount };
}
