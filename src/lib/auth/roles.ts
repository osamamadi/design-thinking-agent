// Role assignment from server env vars (pure). ADMIN_EMAILS / STAFF_EMAILS are comma-separated,
// case-insensitive and trimmed; admin wins over staff; everyone else is a student. The client can
// never choose its role: only the server writes users/{uid}.role (src/lib/auth/session.ts).
import type { UserRole } from "@/lib/types";

export interface RoleEnv {
  ADMIN_EMAILS?: string;
  STAFF_EMAILS?: string;
}

/** The subset of a decoded Firebase ID token that decides the role. */
export interface RoleToken {
  email?: string | null;
  email_verified?: boolean;
}

export function parseEmailList(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0),
  );
}

/** Role for an email (verification is the caller's job: use roleForToken for tokens). */
export function roleForEmail(email: string | null | undefined, env: RoleEnv): UserRole {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized) return "student";
  if (parseEmailList(env.ADMIN_EMAILS).has(normalized)) return "admin";
  if (parseEmailList(env.STAFF_EMAILS).has(normalized)) return "staff";
  return "student";
}

/** Only a VERIFIED email can grant admin/staff; anything else is a student. */
export function roleForToken(token: RoleToken, env: RoleEnv): UserRole {
  return token.email_verified === true ? roleForEmail(token.email, env) : "student";
}
