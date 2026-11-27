import { he } from "@/i18n/he";
import type { FlowErrorCode, TeamActionResult } from "@/lib/types";

/** Hebrew for a failed /api/team request (join, create, leave, set_password). */
export function teamErrorText(code: FlowErrorCode): string {
  return code === "forbidden" || code === "unknown" ? he.team.errors.other : he.team.errors[code];
}

/**
 * For the "change room password" forms: null when saved, else the line to show. `not_in_team`
 * means the student is already out (another tab, or the admin moved them).
 */
export function passwordSaveText(result: TeamActionResult): string | null {
  if (result.ok) return null;
  if (result.code === "invalid_password" || result.code === "not_in_team") {
    return teamErrorText(result.code);
  }
  return he.team.passwordError;
}
