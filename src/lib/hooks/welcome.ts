"use client";

// Welcome back (docs/simplify-contract.md Track B 8): calls POST /api/presence when the chat
// opens and every 5 minutes while the tab is visible, decides whether the card shows
// (shouldShowWelcome; "shown" is kept in sessionStorage), and builds the summary from the saved
// project only. No model call anywhere in this path. The card itself is built later (UI).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SinceItem, WelcomeSummary } from "@/lib/types";
import { postPresence, PRESENCE_POLL_MS, WELCOME_SHOWN_KEY } from "@/lib/welcome/client";
import { shouldShowWelcome, welcomeSummary } from "@/lib/welcome/summary";
import { useFirebaseUser } from "./auth";
import { useProject } from "./team";

export interface UseWelcomeBackResult {
  /** The card is open. */
  open: boolean;
  close: () => void;
  /** Reopen from the chat header ("איפה אנחנו?"). */
  reopen: () => void;
  /** Null until the project is loaded. */
  summary: WelcomeSummary | null;
  /** What changed while the caller was away (newest first, at most 3). */
  since: SinceItem[];
}

function readShown(): boolean {
  try {
    return window.sessionStorage.getItem(WELCOME_SHOWN_KEY) === "1";
  } catch {
    return false;
  }
}

function markShown(): void {
  try {
    window.sessionStorage.setItem(WELCOME_SHOWN_KEY, "1");
  } catch {
    // storage blocked: the card may show again next time, which is harmless
  }
}

export function useWelcomeBack(projectId: string | null | undefined): UseWelcomeBackResult {
  const user = useFirebaseUser();
  const { project } = useProject(projectId);
  const [open, setOpen] = useState(false);
  const [since, setSince] = useState<SinceItem[]>([]);
  const checking = useRef(false);

  useEffect(() => {
    if (!user || !projectId) return;
    let active = true;
    const check = async () => {
      if (checking.current || document.visibilityState !== "visible") return;
      checking.current = true;
      try {
        const result = await postPresence(() => user.getIdToken());
        if (!active || !result.ok) return;
        const show = shouldShowWelcome({
          previousSeenAt: result.previousSeenAt,
          now: Date.now(),
          shownThisSession: readShown(),
        });
        if (show) {
          setSince(result.since);
          setOpen(true);
          markShown();
        }
      } finally {
        checking.current = false;
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), PRESENCE_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, projectId]);

  const close = useCallback(() => setOpen(false), []);
  const reopen = useCallback(() => setOpen(true), []);
  const summary = useMemo(() => (project ? welcomeSummary(project) : null), [project]);

  return { open, close, reopen, summary, since };
}
