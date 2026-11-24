"use client";

import { createContext } from "react";
import type { SessionUser } from "@/lib/dev-mock/user";
import type { UseAuthResult } from "@/lib/types";

export interface AuthContextValue extends UseAuthResult {
  /** The signed-in user for ID tokens and the uid (a Firebase `User`, or the fake mock user). */
  firebaseUser: SessionUser | null;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
