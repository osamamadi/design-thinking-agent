// "View as" (pure, shared by the server and the client): the one real admin can look at the app
// as staff or as a student with his own account. A view can only LOWER privileges: the
// effective role is the lower of the real role and the requested view, and the server honours
// the `x-view-as` header only for a real admin (src/lib/auth/session.ts). The stored
// users/{uid}.role is always the real role.
import type { UserRole } from "@/lib/types";

export type ViewAs = UserRole;

/** Request header carrying the requested view (lower case, as Fetch normalises it). */
export const VIEW_AS_HEADER = "x-view-as";

/** localStorage key of the admin's chosen view (per browser). */
export const VIEW_AS_STORAGE_KEY = "dt-view-as";

const RANK: Record<UserRole, number> = { student: 0, staff: 1, admin: 2 };

/** "admin" | "staff" | "student" (case-insensitive, trimmed); anything else -> null. */
export function parseViewAs(raw: unknown): ViewAs | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  return Object.hasOwn(RANK, value) ? (value as ViewAs) : null;
}

/** The lower of the two roles; no (or an invalid) view -> the real role. Never raises. */
export function effectiveRole(realRole: UserRole, requested: unknown): UserRole {
  const view = parseViewAs(requested);
  if (!view) return realRole;
  return RANK[view] < RANK[realRole] ? view : realRole;
}

/** The view worth sending: null when there is nothing to lower (no view, or "admin"). */
export function viewAsOverride(view: ViewAs | null | undefined): ViewAs | null {
  return view && view !== "admin" ? view : null;
}

/** `Authorization: Bearer <token>` plus `x-view-as` only while an override is active. */
export function authHeaders(token: string, view: ViewAs | null = null): Record<string, string> {
  const override = viewAsOverride(view);
  return {
    Authorization: `Bearer ${token}`,
    ...(override ? { [VIEW_AS_HEADER]: override } : {}),
  };
}
