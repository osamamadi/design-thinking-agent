"use client";

// AuthProvider + useAuth. Mount <AuthProvider> once in the root layout (inside <body>).
// Google popup sign-in (real Firebase Auth); first sign-in creates users/{uid}. After every
// sign-in (and session restore) POST /api/session runs once so the server sets the role.
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ensureUserDoc, setOnboardingCompleted, subscribeUser } from "@/lib/data/client";
import { newUserDoc } from "@/lib/data/users";
import { toUserProfile } from "@/lib/data/convert";
import { getClientAuth } from "@/lib/firebase/client";
import { acceptFlow, postFlow } from "@/lib/flow/client";
import type { UseAuthResult, UserProfile } from "@/lib/types";

interface AuthContextValue extends UseAuthResult {
  /** The Firebase user (for ID tokens). Internal to the hooks; pages use `user`. */
  firebaseUser: User | null;
  /** POST /api/session has answered (or failed) for this user: `user.role` is the server's. */
  sessionChecked: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface SessionState {
  firebaseUser: User | null;
  profile: UserProfile | null;
  resolved: boolean; // onAuthStateChanged has fired at least once
  sessionChecked: boolean;
}

function fallbackProfile(user: User): UserProfile {
  return toUserProfile(user.uid, newUserDoc(user, Date.now()));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({
    firebaseUser: null,
    profile: null,
    resolved: false,
    sessionChecked: false,
  });

  useEffect(() => {
    let unsubscribeUser: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(getClientAuth(), (user) => {
      unsubscribeUser?.();
      unsubscribeUser = undefined;
      if (!user) {
        setSession({ firebaseUser: null, profile: null, resolved: true, sessionChecked: false });
        return;
      }
      setSession({ firebaseUser: user, profile: null, resolved: true, sessionChecked: false });
      // Fire-and-forget: the role arrives through the user doc listener below.
      void postFlow("/api/session", {}, () => user.getIdToken(), acceptFlow.role).then((result) => {
        if (!result.ok) console.error("[auth] /api/session failed", result.code);
        setSession((s) => (s.firebaseUser === user ? { ...s, sessionChecked: true } : s));
      });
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

  const { firebaseUser, profile, resolved, sessionChecked } = session;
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
      sessionChecked,
      signInWithGoogle,
      signOut,
      completeOnboarding,
    };
  }, [
    resolved,
    firebaseUser,
    profile,
    sessionChecked,
    signInWithGoogle,
    signOut,
    completeOnboarding,
  ]);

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

/** Internal: true once POST /api/session answered for the signed-in user. */
export function useSessionChecked(): boolean {
  return useAuthContext().sessionChecked;
}

/** Internal: the Firebase user, for ID tokens and the signed-in uid. */
export function useFirebaseUser(): User | null {
  return useAuthContext().firebaseUser;
}
