// The fake signed-in user of the dev mock mode (shared by the client and the server).
import type { UserSeed } from "@/lib/data/users";

export const MOCK_UID = "dev-mock-user";

/** Sent as the Bearer token; the server ignores tokens entirely in mock mode. */
export const MOCK_TOKEN = "dev-mock-token";

export const MOCK_USER_SEED: UserSeed = {
  displayName: "משתמש בדיקה",
  email: "dev-mock@example.test",
  photoURL: null,
};

/** Structural stand-in for the parts of a Firebase `User` the hooks use. */
export interface SessionUser {
  uid: string;
  getIdToken(): Promise<string>;
}

export const MOCK_SESSION_USER: SessionUser = {
  uid: MOCK_UID,
  getIdToken: async () => MOCK_TOKEN,
};
