"use client";

// AuthProvider + useAuth. Mount <AuthProvider> once in the root layout (inside <body>).
// Google popup sign-in (Auth emulator in dev); first sign-in creates users/{uid}.
// With DEV_MOCK=1 (dev only) the mock provider in ./mock-auth.tsx is used instead.
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ensureUserDoc, setOnboardingCompleted, subscribeUser } from "@/lib/data/client";
import { newUserDoc } from "@/lib/data/users";
import { toUserProfile } from "@/lib/data/convert";
import { isDevMock } from "@/lib/dev-mock/enabled";
import type { SessionUser } from "@/lib/dev-mock/user";
import { getClientAuth } from "@/lib/firebase/client";
import type { UseAuthResult, UserProfile } from "@/lib/types";
import { AuthContext, type AuthContextValue } from "./auth-context";
import { MockAuthProvider } from "./mock-auth";

interface SessionState {
  firebaseUser: User | null;
  profile: UserProfile | null;
  resolved: boolean; // onAuthStateChanged has fired at least once
}

function fallbackProfile(user: User): UserProfile {
  return toUserProfile(user.uid, newUserDoc(user, Date.now()));
}

/** Mount once in the root layout. Real Firebase auth, or the fake user in dev mock mode. */
export function AuthProvider({ children }: { children: ReactNode }) {
  return isDevMock() ? (
    <MockAuthProvider>{children}</MockAuthProvider>
  ) : (
    <FirebaseAuthProvider>{children}</FirebaseAuthProvider>
  );
}

function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({
    firebaseUser: null,
    profile: null,
    resolved: false,
  });

  useEffect(() => {
    let unsubscribeUser: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(getClientAuth(), (user) => {
      unsubscribeUser?.();
      unsubscribeUser = undefined;
      if (!user) {
        setSession({ firebaseUser: null, profile: null, resolved: true });
        return;
      }
      setSession({ firebaseUser: user, profile: null, resolved: true });
      ensureUserDoc(user.uid, user).catch((error: unknown) =>
        console.error("[auth] could not create the user document", error),
      );
      unsubscribeUser = subscribeUser(
        user.uid,
        (profile) => {
          // null = the doc is being created; the next snapshot carries it.
          if (profile) setSession((s) => (s.firebaseUser === user ? { ...s, profile } : s));
        },
        (error) => {
          console.error("[auth] user document listener failed", error);
          setSession((s) =>
            s.firebaseUser === user ? { ...s, profile: s.profile ?? fallbackProfile(user) } : s,
          );
        },
      );
    });
    return () => {
      unsubscribeUser?.();
      unsubscribeAuth();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(getClientAuth(), new GoogleAuthProvider());
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(getClientAuth());
  }, []);

  const { firebaseUser, profile, resolved } = session;
  const completeOnboarding = useCallback(async () => {
    if (!firebaseUser) throw new Error("Not signed in");
    await setOnboardingCompleted(firebaseUser.uid);
  }, [firebaseUser]);

  const value = useMemo<AuthContextValue>(() => {
    const status: UseAuthResult["status"] = !resolved
      ? "loading"
      : !firebaseUser
        ? "signed-out"
        : profile
          ? "signed-in"
          : "loading";
    return {
      status,
      user: status === "signed-in" ? profile : null,
      firebaseUser,
      signInWithGoogle,
      signOut,
      completeOnboarding,
    };
  }, [resolved, firebaseUser, profile, signInWithGoogle, signOut, completeOnboarding]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuthContext(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}

/** Referentially stable between renders unless auth state changes. */
export function useAuth(): UseAuthResult {
  return useAuthContext();
}

/** Internal: the signed-in user (uid + ID token), real or mock. */
export function useFirebaseUser(): SessionUser | null {
  return useAuthContext().firebaseUser;
}
