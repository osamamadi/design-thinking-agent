// The ONE workshop every student is in (docs/simplify-contract.md, Track A). Client-safe: the
// team listener, the admin's /admin redirect and the server all read this constant.
// The server creates workshops/default when it is missing (ensureDefaultWorkshop in
// src/lib/data/workshops.ts) and points every student's `activeWorkshop` at it (POST /api/session).
import type { Team } from "@/lib/types";

export const DEFAULT_WORKSHOP_ID = "default";

/**
 * The student's team in the default workshop, from all the teams they are a member of (useMyTeam).
 * A leftover room in an old test workshop is never picked.
 */
export function teamInDefaultWorkshop(teams: readonly Team[]): Team | null {
  return teams.find((t) => t.workshopId === DEFAULT_WORKSHOP_ID) ?? null;
}
