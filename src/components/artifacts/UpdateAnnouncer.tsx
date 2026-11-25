import { he } from "@/i18n/he";
import { ARTIFACT_KEYS, type ArtifactKey } from "./logic";

/** Says "our work was updated: ideas board" to screen readers, whether the panel is open or not. */
export function UpdateAnnouncer({ updated }: { updated: ReadonlySet<ArtifactKey> }) {
  const names = ARTIFACT_KEYS.filter((k) => updated.has(k)).map((k) => he.artifacts.sections[k]);
  return (
    <span role="status" className="sr-only">
      {names.length ? he.artifacts.announce(names.join(", ")) : ""}
    </span>
  );
}
