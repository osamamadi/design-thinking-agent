"use client";
// Mock auth (UI track only). See readMockSwitches() in ./store for the ?mock= switches.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { UseAuthResult } from "@/lib/types";
import {
  mockFlags,
  mockStore,
  readMockSwitches,
  saveMockMode,
  wait,
  type MockAuthMode,
} from "./store";

type Status = UseAuthResult["status"];
const AuthContext = createContext<UseAuthResult | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const snapshot = useSyncExternalStore(mockStore.subscribe, mockStore.get, mockStore.get);

  useEffect(() => {
    const { mode } = readMockSwitches();
    if (mockFlags().empty) mockStore.set((s) => ({ ...s, conversations: [], messages: {} }));
    applyMode(mode);
    // Short delay so the loading state is visible, like a real auth check.
    const t = setTimeout(() => setStatus(mode === "signed-out" ? "signed-out" : "signed-in"), 350);
    return () => clearTimeout(t);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await wait(700);
    applyMode("signed-in");
    saveMockMode("signed-in");
    setStatus("signed-in");
  }, []);

  const signOut = useCallback(async () => {
    await wait(200);
    saveMockMode("signed-out");
    setStatus("signed-out");
  }, []);

  const completeOnboarding = useCallback(async () => {
    await wait(300);
    mockStore.set((s) => ({ ...s, user: { ...s.user, onboardingCompleted: true } }));
    saveMockMode("signed-in");
  }, []);

  const value = useMemo<UseAuthResult>(
    () => ({
      status,
      user: status === "signed-in" ? snapshot.user : null,
      signInWithGoogle,
      signOut,
      completeOnboarding,
    }),
    [status, snapshot.user, signInWithGoogle, signOut, completeOnboarding],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function applyMode(mode: MockAuthMode) {
  mockStore.set((s) => ({ ...s, user: { ...s.user, onboardingCompleted: mode !== "first-time" } }));
}

export function useAuth(): UseAuthResult {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
