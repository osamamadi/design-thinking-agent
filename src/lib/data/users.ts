// User repository + the shape of a new user document (shared by the client, which creates
// its own doc on first sign-in, and the server, which creates it if an API call arrives first).
// `role`, `researchConsent` and `activeWorkshop` are server-written only (firestore.rules).
import type { ActiveWorkshop, UserProfile, UserRole } from "@/lib/types";
import { toUserProfile } from "./convert";
import { paths } from "./paths";
import type { DocStore } from "./store";

export interface UserSeed {
  displayName: string | null | undefined;
  email: string | null | undefined;
  photoURL: string | null | undefined;
}

/**
 * EXACTLY the keys firestore.rules allows on a client create (onboardingCompleted must be false).
 * Never add a key here: the client create would be refused. Server-only fields are added by the
 * server next to this doc (see src/lib/auth/session.ts).
 */
export function newUserDoc(seed: UserSeed, now: number) {
  return {
    displayName: seed.displayName ?? "",
    email: seed.email ?? "",
    photoURL: seed.photoURL ?? null,
    onboardingCompleted: false,
    createdAt: now,
    stats: { studentMessages: 0 },
    badges: {},
  };
}

export interface UserRepository {
  get(uid: string): Promise<UserProfile | null>;
  /** Server: creates the doc (newUserDoc + role) only if it does not exist. False = it existed. */
  createWithRole(uid: string, seed: UserSeed, role: UserRole, now: number): Promise<boolean>;
  setRole(uid: string, role: UserRole): Promise<void>;
  /** The research choice; can be changed any time (POST /api/consent). */
  setConsent(uid: string, agreed: boolean, now: number): Promise<void>;
  setActiveWorkshop(uid: string, workshop: ActiveWorkshop): Promise<void>;
}

export function createUserRepository(store: DocStore): UserRepository {
  return {
    async get(uid) {
      const data = await store.get(paths.user(uid));
      return data ? toUserProfile(uid, data) : null;
    },
    createWithRole(uid, seed, role, now) {
      return store.create(paths.user(uid), { ...newUserDoc(seed, now), role });
    },
    async setRole(uid, role) {
      await store.set(paths.user(uid), { role }, { merge: true });
    },
    async setConsent(uid, agreed, now) {
      // `at` does not end in "At": stored as epoch ms (toMillis reads both).
      await store.set(paths.user(uid), { researchConsent: { agreed, at: now } }, { merge: true });
    },
    async setActiveWorkshop(uid, workshop) {
      await store.set(
        paths.user(uid),
        { activeWorkshop: { id: workshop.id, name: workshop.name } },
        { merge: true },
      );
    },
  };
}
