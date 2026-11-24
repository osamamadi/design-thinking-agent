"use client";

// Dev mock mode (DEV_MOCK=1): "Sign in with Google" signs in instantly as a fake user.
// No popup, no Auth emulator, no Firebase SDK. The signed-in flag lives in localStorage;
// the profile comes from the dev server's in-memory store through the data layer.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ensureUserDoc, setOnboardingCompleted, subscribeUser } from "@/lib/data/client";
import { MOCK_SESSION_USER, MOCK_UID, MOCK_USER_SEED } from "@/lib/dev-mock/user";
import type { UserProfile } from "@/lib/types";
import { AuthContext, type AuthContextValue } from "./auth-context";

const STORAGE_KEY = "dev-mock-signed-in";

function fallbackProfile(): UserProfile {
  return {
    uid: MOCK_UID,
    displayName: MOCK_USER_SEED.displayName ?? "",
    email: MOCK_USER_SEED.email ?? "",
    photoURL: null,
    onboardingCompleted: false,
    createdAt: Date.now(),
    stats: { studentMessages: 0 },
    badges: {},
  };
}

export function MockAuthProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null); // null = not read yet
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    // Reading localStorage is only possible in the browser, after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSignedIn(window.localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    ensureUserDoc(MOCK_UID, MOCK_USER_SEED).catch((error: unknown) =>
      console.error("[dev-mock] could not create the mock user", error),
    );
    const unsubscribe = subscribeUser(
      MOCK_UID,
      (next) => {
        if (next) setProfile(next);
      },
      (error) => {
        console.error("[dev-mock] user listener failed", error);
        setProfile((current) => current ?? fallbackProfile());
      },
    );
    return () => {
      unsubscribe();
      setProfile(null);
    };
  }, [signedIn]);

  const signInWithGoogle = useCallback(async () => {
    window.localStorage.setItem(STORAGE_KEY, "1");
    setSignedIn(true);
  }, []);

  const signOut = useCallback(async () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setSignedIn(false);
  }, []);

  const completeOnboarding = useCallback(async () => {
    await setOnboardingCompleted(MOCK_UID);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const status: AuthContextValue["status"] =
      signedIn === null ? "loading" : !signedIn ? "signed-out" : profile ? "signed-in" : "loading";
    return {
      status,
      user: status === "signed-in" ? profile : null,
      firebaseUser: signedIn ? MOCK_SESSION_USER : null,
      signInWithGoogle,
      signOut,
      completeOnboarding,
    };
  }, [signedIn, profile, signInWithGoogle, signOut, completeOnboarding]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
