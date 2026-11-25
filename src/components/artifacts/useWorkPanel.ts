"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Artifacts } from "@/lib/types";
import type { ArtifactKey } from "./logic";
import { useArtifactUpdates } from "./useArtifactUpdates";

/** md: side panel from here up; below it the panel is a bottom sheet. */
const WIDE_QUERY = "(min-width: 48rem)";
const COLLAPSE_KEY = "dta.workPanel.collapsed";

function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const getWide = () => window.matchMedia(WIDE_QUERY).matches;
const getWideServer = () => false;

export interface WorkPanelState {
  /** md+ (side panel) vs phone (bottom sheet). */
  wide: boolean;
  /** Side panel shown (md+). False until the stored preference was read, to avoid a flash. */
  sideOpen: boolean;
  sheetOpen: boolean;
  /** The panel is on screen right now (side panel open on md+, or the sheet open on phones). */
  visible: boolean;
  /** Something changed while the panel was not on screen. */
  unread: boolean;
  updated: ReadonlySet<ArtifactKey>;
  toggle: () => void;
  collapse: () => void;
  closeSheet: () => void;
}

/** Open/closed state of the chat's work panel, the per-browser collapse preference and the unread dot. */
export function useWorkPanel(artifacts: Artifacts | null | undefined): WorkPanelState {
  const wide = useSyncExternalStore(subscribeWide, getWide, getWideServer);
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [seenCount, setSeenCount] = useState(0);
  const { updated, changeCount } = useArtifactUpdates(artifacts);

  useEffect(() => {
    let stored = false;
    try {
      stored = localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      // ignore (private mode, blocked storage)
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted UI pref after hydration
    setCollapsed(stored);
  }, []);

  // Growing past md with the sheet open: the side panel takes over.
  if (wide && sheetOpen) setSheetOpen(false);

  const sideOpen = collapsed === false;
  const visible = wide ? sideOpen : sheetOpen;
  if (visible && seenCount !== changeCount) setSeenCount(changeCount);
  const unread = !visible && changeCount > seenCount;

  const persist = useCallback((next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  }, []);

  const toggle = useCallback(() => {
    if (window.matchMedia(WIDE_QUERY).matches) persist(collapsed === false);
    else setSheetOpen((o) => !o);
  }, [collapsed, persist]);
  const collapse = useCallback(() => persist(true), [persist]);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  return { wide, sideOpen, sheetOpen, visible, unread, updated, toggle, collapse, closeSheet };
}
