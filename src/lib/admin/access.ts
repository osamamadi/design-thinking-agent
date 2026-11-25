// Admin access rules and request bodies (pure, shared by the routes and the client).
// docs/phase-3-contract.md "Admin server": admin + staff can read; only admin can create/close
// workshops and export. Everybody else gets 404 (the admin area does not exist for them).
import type { AdminErrorCode, ExportFile, UserRole, WorkshopStatus } from "@/lib/types";

/** `read`: the admin pages (admin, staff). `manage`: create/close workshops, exports (admin). */
export type AdminLevel = "read" | "manage";

export function canAccessAdmin(role: UserRole, level: AdminLevel): boolean {
  if (role === "admin") return true;
  return role === "staff" && level === "read";
}

export const ADMIN_ERROR_STATUS: Record<AdminErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  not_found: 404,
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

export const EXPORT_FILES: readonly ExportFile[] = ["messages", "events", "participants"];

export function parseExportFile(value: string | null): ExportFile | null {
  return (EXPORT_FILES as readonly (string | null)[]).includes(value)
    ? (value as ExportFile)
    : null;
}
