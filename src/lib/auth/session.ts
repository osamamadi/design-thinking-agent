// Who is calling (server only). Every API route calls resolveCaller after verifying the ID token:
// it creates users/{uid} when missing (newUserDoc + role) and rewrites `role` only when it
// changed (e.g. an email was added to ADMIN_EMAILS). Framework-free so it runs against the
// in-memory store in tests.
import { toUserProfile } from "@/lib/data/convert";
import { paths } from "@/lib/data/paths";
import type { DocStore } from "@/lib/data/store";
import { createUserRepository, type UserSeed } from "@/lib/data/users";
import type { UserRole } from "@/lib/types";
import { roleForToken, type RoleEnv } from "./roles";
import { effectiveRole } from "./view-as";

/** The subset of firebase-admin's DecodedIdToken used here. */
export interface CallerToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: unknown;
  picture?: string;
}

export interface Caller {
  uid: string;
  /**
   * The EFFECTIVE role: every permission check uses this. Equals `realRole` unless a real admin
   * asked to view the app as a student (`x-view-as`, src/lib/auth/view-as.ts).
   */
  role: UserRole;
  /** What ADMIN_EMAILS grants (and users/{uid}.role stores). Never for checks. */
  realRole: UserRole;
  /** displayName, fallback the email prefix, fallback "" (never the full email). */
  name: string;
  email: string;
  photoURL: string | null;
}

export interface ResolveCallerOptions {
  env?: RoleEnv;
  now?: () => number;
  /** The raw `x-view-as` header value. Honoured only for a real admin; it can only lower. */
  viewAs?: string | null;
}

export function seedFromToken(token: CallerToken): UserSeed {
  return {
    displayName: typeof token.name === "string" ? token.name : null,
    email: token.email ?? null,
    photoURL: token.picture ?? null,
  };
}

export function displayNameOf(displayName: string, email: string): string {
  return displayName.trim() || email.split("@")[0] || "";
}

export async function resolveCaller(
  token: CallerToken,
  store: DocStore,
  options: ResolveCallerOptions = {},
): Promise<Caller> {
  const env: RoleEnv = options.env ?? { ADMIN_EMAILS: process.env.ADMIN_EMAILS };
  const now = options.now ?? Date.now;
  const role = roleForToken(token, env);
  const users = createUserRepository(store);
  const seed = seedFromToken(token);

  const path = paths.user(token.uid);
  let data = await store.get(path);
  if (!data) {
    // Resolves false when the client created it in the meantime; the role check below covers it.
    await users.createWithRole(token.uid, seed, role, now());
    data = await store.get(path);
  }
  // The stored role is ALWAYS the real one; the view never reaches the database. A stale value
  // (e.g. the removed "staff" role) differs from `role` and is rewritten here.
  if (data && data.role !== role) await users.setRole(token.uid, role);

  const profile = toUserProfile(token.uid, data ?? {});
  const email = profile.email || token.email || "";
  return {
    uid: token.uid,
    // Students cannot use a view at all (not even to lower themselves).
    role: role === "admin" ? effectiveRole(role, options.viewAs) : role,
    realRole: role,
    name: displayNameOf(profile.displayName || (seed.displayName ?? ""), email),
    email,
    photoURL: profile.photoURL ?? seed.photoURL ?? null,
  };
}
