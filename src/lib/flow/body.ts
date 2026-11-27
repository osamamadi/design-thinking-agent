// Request bodies and status codes of the student-flow routes (pure, shared by routes and client).
// Routes: POST /api/session, /api/consent, /api/workshop/join, /api/team, GET /api/rooms
// (docs/phase-3-contract.md, docs/rooms-contract.md).
import { JOIN_CODE_LENGTH, parseCode } from "@/lib/data/code-format";
import { validatePassword } from "@/lib/data/password-format";
import { isValidId } from "@/lib/ids";
import type { FlowErrorCode, TeamActionBody } from "@/lib/types";

/** Team names are shown in headers and the admin table; keep them short. */
export const MAX_TEAM_NAME_CHARS = 40;
/** Generous upper bound for a typed code before normalisation (spaces / dashes are stripped). */
const MAX_CODE_INPUT_CHARS = 20;

export const FLOW_ERROR_STATUS: Record<FlowErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  forbidden: 403,
  wrong_password: 403,
  invalid_password: 400,
  room_not_open: 409,
  not_found: 404,
  workshop_closed: 409,
  no_workshop: 409,
  team_full: 409,
  already_in_team: 409,
  name_taken: 409,
  not_in_team: 409,
  too_many_attempts: 429,
  unknown: 500,
};

/**
 * A body that is well-formed JSON but answers a specific error instead of `invalid_request`
 * (a room password that is not 4-64 characters: `invalid_password`, never throttled).
 */
export class BodyError {
  constructor(readonly code: FlowErrorCode) {}
}

export function isFlowErrorCode(value: unknown): value is FlowErrorCode {
  return typeof value === "string" && Object.hasOwn(FLOW_ERROR_STATUS, value);
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** A typed code -> exactly `length` ASCII digits (Arabic-Indic digits converted), else null. */
const codeInput = (value: unknown, length: number): string | null =>
  typeof value === "string" && value.length <= MAX_CODE_INPUT_CHARS
    ? parseCode(value, length)
    : null;

export function parseConsentBody(value: unknown): { agreed: boolean } | null {
  const v = record(value);
  return v && typeof v.agreed === "boolean" ? { agreed: v.agreed } : null;
}

/** `{ joinCode }`: exactly 6 digits after normalisation (a malformed code is never counted). */
export function parseJoinWorkshopBody(value: unknown): { joinCode: string } | null {
  const joinCode = codeInput(record(value)?.joinCode, JOIN_CODE_LENGTH);
  return joinCode ? { joinCode } : null;
}

/** Whitespace collapsed; 1..MAX_TEAM_NAME_CHARS code points. */
export function normalizeTeamName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  const length = Array.from(name).length;
  return length > 0 && length <= MAX_TEAM_NAME_CHARS ? name : null;
}

/**
 * A room password: must be a string (else null = `invalid_request`); trimmed + NFC and 4..64
 * characters, else `BodyError("invalid_password")`. Shared with the admin reset body.
 */
export function passwordInput(value: unknown): string | BodyError | null {
  if (typeof value !== "string") return null;
  return validatePassword(value) ?? new BodyError("invalid_password");
}

/**
 * POST /api/team. The other fields are checked first: a malformed body is `invalid_request`
 * whatever the password.
 */
export function parseTeamActionBody(value: unknown): TeamActionBody | BodyError | null {
  const v = record(value);
  if (v?.action === "leave") return { action: "leave" };
  const password = v ? passwordInput(v.password) : null;
  if (password === null) return null;
  if (v?.action === "create") {
    const name = normalizeTeamName(v.name);
    if (!name) return null;
    return password instanceof BodyError ? password : { action: "create", name, password };
  }
  if (v?.action === "join") {
    if (!isValidId(v.teamId)) return null;
    const teamId = v.teamId;
    return password instanceof BodyError ? password : { action: "join", teamId, password };
  }
  if (v?.action === "set_password") {
    return password instanceof BodyError ? password : { action: "set_password", password };
  }
  return null;
}
