// In-memory mock store (UI track only). Replaced by the real hooks at merge.
// A tiny external store so the sidebar, home and chat all see the same data.
"use client";

import type { BadgeId, Conversation, Message, UserProfile } from "@/lib/types";
import { seedConversations, seedMessages, seedUser } from "./data";

export type MockAuthMode = "signed-in" | "signed-out" | "first-time";

export interface MockFlags {
  /** `?mock=empty`: no conversations, no badges. */
  empty: boolean;
  /** `?mock=error`: conversation list and conversation loads fail. */
  error: boolean;
}

interface State {
  user: UserProfile;
  conversations: Conversation[];
  messages: Record<string, Message[]>;
}

let state: State = {
  user: seedUser(),
  conversations: seedConversations(),
  messages: seedMessages(),
};
const listeners = new Set<() => void>();

export const mockStore = {
  get: (): State => state,
  set(patch: (s: State) => State) {
    state = patch(state);
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

const AUTH_KEY = "dta.mock.auth";
const FLAGS_KEY = "dta.mock.flags";

/**
 * Mock switches, read once on the client.
 *   ?mock=signed-out   show the sign-in screen
 *   ?mock=first-time   signed in, onboarding not completed
 *   ?mock=signed-in    back to the normal signed-in user
 *   ?mock=empty        no conversations or badges (empty states)
 *   ?mock=error        lists and conversations fail to load (error states)
 *   ?mock=reset        clear everything above
 * Auth mode and flags are remembered in localStorage so they survive navigation.
 */
export function readMockSwitches(): { mode: MockAuthMode; flags: MockFlags } {
  let mode: MockAuthMode = "signed-in";
  let flags: MockFlags = { empty: false, error: false };
  try {
    const savedMode = localStorage.getItem(AUTH_KEY);
    if (savedMode === "signed-out" || savedMode === "first-time") mode = savedMode;
    const savedFlags = localStorage.getItem(FLAGS_KEY);
    if (savedFlags) flags = { ...flags, ...(JSON.parse(savedFlags) as Partial<MockFlags>) };
    const q = new URLSearchParams(window.location.search).get("mock");
    if (q === "signed-out" || q === "first-time" || q === "signed-in") mode = q;
    if (q === "empty") flags = { ...flags, empty: true };
    if (q === "error") flags = { ...flags, error: true };
    if (q === "reset") {
      mode = "signed-in";
      flags = { empty: false, error: false };
    }
    localStorage.setItem(AUTH_KEY, mode);
    localStorage.setItem(FLAGS_KEY, JSON.stringify(flags));
  } catch {
    // Storage blocked: defaults are fine for a mock.
  }
  return { mode, flags };
}

export function saveMockMode(mode: MockAuthMode) {
  try {
    localStorage.setItem(AUTH_KEY, mode);
  } catch {
    // ignore
  }
}

let cachedFlags: MockFlags | null = null;
export function mockFlags(): MockFlags {
  if (cachedFlags) return cachedFlags;
  cachedFlags =
    typeof window === "undefined" ? { empty: false, error: false } : readMockSwitches().flags;
  return cachedFlags;
}

export function unlockBadges(user: UserProfile, studentMessages: number): BadgeId[] {
  const out: BadgeId[] = [];
  if (studentMessages >= 1 && !user.badges["first-answer"]) out.push("first-answer");
  if (studentMessages >= 10 && !user.badges["ten-messages"]) out.push("ten-messages");
  return out;
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
