// Request bodies and status codes of the student-flow routes (pure, shared by routes and client).
// Routes: POST /api/session, /api/consent, /api/workshop/join, /api/team (docs/phase-3-contract.md).
import type { FlowErrorCode, TeamActionBody } from "@/lib/types";

/** Team names are shown in headers and the admin table; keep them short. */
export const MAX_TEAM_NAME_CHARS = 40;
/** Generous upper bound for a typed code (spaces/dashes are stripped later). */
const MAX_CODE_INPUT_CHARS = 20;

export const FLOW_ERROR_STATUS: Record<FlowErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  workshop_closed: 409,
  no_workshop: 409,
  team_full: 409,
  already_in_team: 409,
  unknown: 500,
};

export function isFlowErrorCode(value: unknown): value is FlowErrorCode {
  return typeof value === "string" && Object.hasOwn(FLOW_ERROR_STATUS, value);
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const codeInput = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_CODE_INPUT_CHARS ? trimmed : null;
};

export function parseConsentBody(value: unknown): { agreed: boolean } | null {
  const v = record(value);
  return v && typeof v.agreed === "boolean" ? { agreed: v.agreed } : null;
}

export function parseJoinWorkshopBody(value: unknown): { joinCode: string } | null {
  const joinCode = codeInput(record(value)?.joinCode);
  return joinCode ? { joinCode } : null;
}

/** Whitespace collapsed; 1..MAX_TEAM_NAME_CHARS code points. */
export function normalizeTeamName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  const length = Array.from(name).length;
  return length > 0 && length <= MAX_TEAM_NAME_CHARS ? name : null;
}

export function parseTeamActionBody(value: unknown): TeamActionBody | null {
  const v = record(value);
  if (v?.action === "create") {
    const name = normalizeTeamName(v.name);
    return name ? { action: "create", name } : null;
  }
  if (v?.action === "join") {
    const teamCode = codeInput(v.teamCode);
    return teamCode ? { action: "join", teamCode } : null;
  }
  return null;
}
