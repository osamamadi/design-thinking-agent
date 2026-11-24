// User repository + the shape of a new user document (shared by the client, which creates
// its own doc on first sign-in, and the server, which creates it if a turn arrives first).
import type { UserProfile } from "@/lib/types";
import { toUserProfile } from "./convert";
import { paths } from "./paths";
import type { DocStore } from "./store";

export interface UserSeed {
  displayName: string | null | undefined;
  email: string | null | undefined;
  photoURL: string | null | undefined;
}

/** Exactly the keys firestore.rules allows on create (onboardingCompleted must be false). */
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
}

export function createUserRepository(store: DocStore): UserRepository {
  return {
    async get(uid) {
      const data = await store.get(paths.user(uid));
      return data ? toUserProfile(uid, data) : null;
    },
  };
}
