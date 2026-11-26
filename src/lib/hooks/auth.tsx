"use client";

// AuthProvider + useAuth. Mount <AuthProvider> once in the root layout (inside <body>).
// Google popup sign-in (real Firebase Auth); first sign-in creates users/{uid}. After every
// sign-in (and session restore) POST /api/session runs so the server sets the role, and again
// whenever the admin switches "View as": `user.role` is the server's EFFECTIVE role
// (src/lib/auth/view-as.ts), `user.realRole` the stored one.
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { effectiveRole, type ViewAs } from "@/lib/auth/view-as";
import { ensureUserDoc, setOnboardingCompleted, subscribeUser } from "@/lib/data/client";
import { newUserDoc } from "@/lib/data/users";
import { toUserProfile } from "@/lib/data/convert";
import { getClientAuth } from "@/lib/firebase/client";
import { acceptFlow, postFlow } from "@/lib/flow/client";
import { clearPendingJoin } from "@/lib/flow/pending-join";
import type { AuthUser, UseAuthResult, UserProfile, UserRole } from "@/lib/types";
import { useViewAsState } from "./view-as";

interface AuthContextValue extends UseAuthResult {
  /** The Firebase user (for ID tokens). Internal to the hooks; pages use `user`. */
  firebaseUser: User | null;
  /** POST /api/session answered (or failed) for this user AND view: `user.role` is the server's. */
  sessionChecked: boolean;
  /** The admin's chosen view ("admin" = none). */
  viewAs: ViewAs;
  setViewAs: (view: ViewAs) => void;
  /** The real role as far as known (also while a view switch loads and `user` is null). */
  realRole: UserRole | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface SessionState {
  firebaseUser: User | null;
  profile: UserProfile | null;
  resolved: boolean; // onAuthStateChanged has fired at least once
}

/** The /api/session answer for one user + view (`roles` null = the call failed). */
interface ServerSession {
  user: User;
  view: ViewAs;
  roles: { role: UserRole; realRole: UserRole } | null;
}

function fallbackProfile(user: User): UserProfile {
  return toUserProfile(user.uid, newUserDoc(user, Date.now()));
}

/** Before the server answers: the server's rule applied to the stored role (it only lowers). */
function guessRole(stored: UserRole, view: ViewAs): UserRole {
  return stored === "admin" ? effectiveRole(stored, view) : stored;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // First, so the stored view is read (and the request override set) before anyone signs in.
  const { loaded: viewLoaded, view, setView } = useViewAsState();
  const [session, setSession] = useState<SessionState>({
    firebaseUser: null,
    profile: null,
    resolved: false,
  });
  const [server, setServer] = useState<ServerSession | null>(null);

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

  // POST /api/session for this user and view; it runs again on every view switch.
  const { firebaseUser, profile, resolved } = session;
  useEffect(() => {
    if (!firebaseUser || !viewLoaded) return;
    let cancelled = false;
    const getToken = () => firebaseUser.getIdToken();
    void postFlow("/api/session", {}, getToken, acceptFlow.session).then((result) => {
      if (cancelled) return;
      if (!result.ok) console.error("[auth] /api/session failed", result.code);
      const roles = result.ok ? { role: result.role, realRole: result.realRole } : null;
      // Only a real admin keeps a view; anyone else drops a stale stored one.
      if (roles && roles.realRole !== "admin" && view !== "admin") setView("admin");
      setServer({ user: firebaseUser, view, roles });
    });
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, view, viewLoaded, setView]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(getClientAuth(), new GoogleAuthProvider());
  }, []);

  const signOut = useCallback(async () => {
    setView("admin");
    clearPendingJoin(); // a join link never outlives the session that opened it
    await firebaseSignOut(getClientAuth());
  }, [setView]);

  const completeOnboarding = useCallback(async () => {
    if (!firebaseUser) throw new Error("Not signed in");
    await setOnboardingCompleted(firebaseUser.uid);
  }, [firebaseUser]);

  const sessionChecked =
    viewLoaded && !!firebaseUser && server?.user === firebaseUser && server.view === view;
  const roles = sessionChecked ? (server?.roles ?? null) : null;
  // A lowered view waits for the server's answer (normal loading state): no screen renders with
  // a role the server has not confirmed, and nothing from the previous view stays mounted.
  const awaitingView = !!profile && !sessionChecked && profile.role === "admin" && view !== "admin";
  const realRole = roles?.realRole ?? profile?.role ?? null;

  const setViewAs = useCallback(
    (next: ViewAs) => {
      if (realRole === "admin") setView(next);
    },
    [realRole, setView],
  );

  const user = useMemo<AuthUser | null>(
    () =>
      profile
        ? {
            ...profile,
            role: roles?.role ?? guessRole(profile.role, view),
            realRole: roles?.realRole ?? profile.role,
          }
        : null,
    [profile, roles, view],
  );

  const value = useMemo<AuthContextValue>(() => {
    const status: UseAuthResult["status"] = !resolved
      ? "loading"
      : !firebaseUser
        ? "signed-out"
        : user && !awaitingView
          ? "signed-in"
          : "loading";
    return {
      status,
      user: status === "signed-in" ? user : null,
      firebaseUser,
      sessionChecked,
      viewAs: view,
      setViewAs,
      realRole,
      signInWithGoogle,
      signOut,
      completeOnboarding,
    };
  }, [
    resolved,
    firebaseUser,
    user,
    awaitingView,
    sessionChecked,
    view,
    setViewAs,
    realRole,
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

/**
 * "View as" for the real admin: the current view ("admin" = none), whether the switcher may be
 * shown (`available`: the real role is admin) and the setter (a no-op for everyone else).
 */
export function useViewAs(): {
  viewAs: ViewAs;
  available: boolean;
  setViewAs: (view: ViewAs) => void;
} {
  const { viewAs, setViewAs, realRole, firebaseUser } = useAuthContext();
  // Known while a switch loads too (`user` is null then), so the banner stays on screen.
  const available = !!firebaseUser && realRole === "admin";
  return useMemo(
    () => ({ viewAs: available ? viewAs : "admin", available, setViewAs }),
    [viewAs, available, setViewAs],
  );
}

/** Internal: true once POST /api/session answered for the signed-in user. */
export function useSessionChecked(): boolean {
  return useAuthContext().sessionChecked;
}

/** Internal: the Firebase user, for ID tokens and the signed-in uid. */
export function useFirebaseUser(): User | null {
  return useAuthContext().firebaseUser;
}
