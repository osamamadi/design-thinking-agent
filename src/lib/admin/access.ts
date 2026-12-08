// Admin access rules and request bodies (pure, shared by the routes and the client).
// docs/phase-3-contract.md "Admin server": only admin can read, create/close workshops and
// export. Everybody else gets 404 (the admin area does not exist for them).
import { validatePassword } from "@/lib/data/password-format";
import { isValidId } from "@/lib/ids";
import type { AdminErrorCode, ExportFile, UserRole, WorkshopStatus } from "@/lib/types";

/** The admin pages and every admin action (create/close workshops, exports): admin only. */
export function canAccessAdmin(role: UserRole): boolean {
  return role === "admin";
}

export const ADMIN_ERROR_STATUS: Record<AdminErrorCode, number> = {
  invalid_request: 400,
  invalid_password: 400,
  unauthorized: 401,
  not_found: 404,
  team_full: 409,
  already_in_team: 409,
  unknown: 500,
};

export function isAdminErrorCode(value: unknown): value is AdminErrorCode {
  return typeof value === "string" && Object.hasOwn(ADMIN_ERROR_STATUS, value);
}

export function adminErrorFromStatus(status: number): AdminErrorCode {
  if (status === 400) return "invalid_request";
  if (status === 401) return "unauthorized";
  if (status === 404) return "not_found";
  return "unknown";
}

export const MAX_WORKSHOP_NAME_CHARS = 80;

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** Whitespace collapsed and trimmed; 1..MAX_WORKSHOP_NAME_CHARS code points. */
export function normalizeWorkshopName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  const length = Array.from(name).length;
  return length > 0 && length <= MAX_WORKSHOP_NAME_CHARS ? name : null;
}

/** POST /api/admin/workshops { name } */
export function parseCreateWorkshopBody(value: unknown): { name: string } | null {
  const name = normalizeWorkshopName(record(value)?.name);
  return name ? { name } : null;
}

/** PATCH /api/admin/workshops/[id] { status } */
export function parseWorkshopStatusBody(value: unknown): { status: WorkshopStatus } | null {
  const status = record(value)?.status;
  return status === "open" || status === "closed" ? { status } : null;
}

export const EXPORT_FILES: readonly ExportFile[] = [
  "messages",
  "events",
  "participants",
  "questionnaire",
];

export function parseExportFile(value: string | null): ExportFile | null {
  return (EXPORT_FILES as readonly (string | null)[]).includes(value)
    ? (value as ExportFile)
    : null;
}

export type MemberActionBody =
  { action: "remove"; uid: string } | { action: "move"; uid: string; toTeamId: string };

/** POST /api/admin/teams/[id]/members { action: "remove", uid } | { action: "move", uid, toTeamId } */
export function parseMemberActionBody(value: unknown): MemberActionBody | null {
  const v = record(value);
  if (!v || !isValidId(v.uid)) return null;
  if (v.action === "remove") return { action: "remove", uid: v.uid };
  if (v.action === "move" && isValidId(v.toTeamId)) {
    return { action: "move", uid: v.uid, toTeamId: v.toTeamId };
  }
  return null;
}

/**
 * POST /api/admin/teams/[id]/password { password }: null = invalid_request (no string),
 * "invalid_password" = not 4-64 characters after trim + NFC.
 */
export function parseRoomPasswordBody(
  value: unknown,
): { password: string } | "invalid_password" | null {
  const raw = record(value)?.password;
  if (typeof raw !== "string") return null;
  const password = validatePassword(raw);
  return password ? { password } : "invalid_password";
}

/**
 * GET /api/admin/teams/[id]?since=<epoch ms>: undefined = no parameter (everything), "invalid"
 * for anything but a non-negative whole number of milliseconds.
 */
export function parseSince(value: string | null): number | undefined | "invalid" {
  if (value === null) return undefined;
  if (!/^\d{1,15}$/.test(value)) return "invalid";
  return Number(value);
}
