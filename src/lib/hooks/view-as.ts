"use client";

// The admin's "View as" choice (per browser, localStorage `dt-view-as`), used by AuthProvider.
// It mirrors the choice into the module-level override that every API client sends as
// `x-view-as` (src/lib/auth/view-as-client.ts). The server decides what it is worth.
import { useCallback, useEffect, useState } from "react";
import type { ViewAs } from "@/lib/auth/view-as";
import { readStoredViewAs, setViewAsOverride, storeViewAs } from "@/lib/auth/view-as-client";

export interface ViewAsState {
  /** false until localStorage was read (after hydration): no session call before that. */
  loaded: boolean;
  /** "admin" = no override. */
  view: ViewAs;
  setView: (view: ViewAs) => void;
}

export function useViewAsState(): ViewAsState {
  const [state, setState] = useState<{ loaded: boolean; view: ViewAs }>({
    loaded: false,
    view: "admin",
  });

  useEffect(() => {
    const stored = readStoredViewAs();
    setViewAsOverride(stored);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the persisted choice after hydration
    setState({ loaded: true, view: stored ?? "admin" });
  }, []);

  const setView = useCallback((view: ViewAs) => {
    // The override changes BEFORE React re-renders, so no request leaves with the old view.
    setViewAsOverride(view);
    storeViewAs(view);
    setState((s) => (s.view === view && s.loaded ? s : { loaded: true, view }));
  }, []);

  return { ...state, setView };
}
