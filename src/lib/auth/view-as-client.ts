// Client side of "View as": the active override (module state, set only by AuthProvider) and
// its persistence in localStorage. Every client API call builds its headers with
// `requestHeaders(token)`, so the admin/flow/chat/stage clients all send the same view.
// The server decides what the view is worth (it ignores it for anyone but a real admin).
import {
  authHeaders,
  parseViewAs,
  VIEW_AS_STORAGE_KEY,
  viewAsOverride,
  type ViewAs,
} from "./view-as";

let current: ViewAs | null = null;

/** The override sent with API calls (null = none: the real role applies). */
export function getViewAsOverride(): ViewAs | null {
  return current;
}

/** Set by AuthProvider only (null clears it). */
export function setViewAsOverride(view: ViewAs | null): void {
  current = viewAsOverride(view);
}

/** Authorization + the active override (if any). */
export function requestHeaders(token: string): Record<string, string> {
  return authHeaders(token, current);
}

/**
 * The stored view, or null (none / unreadable storage). A stored value that is not a valid
 * override (e.g. the removed "staff" view, or garbage) is removed so it never comes back.
 */
export function readStoredViewAs(): ViewAs | null {
  try {
    const raw = localStorage.getItem(VIEW_AS_STORAGE_KEY);
    const view = viewAsOverride(parseViewAs(raw));
    if (raw !== null && !view) localStorage.removeItem(VIEW_AS_STORAGE_KEY);
    return view;
  } catch {
    return null;
  }
}

/** Stores the view; "admin" / null removes the key. Storage failures are ignored. */
export function storeViewAs(view: ViewAs | null): void {
  try {
    const override = viewAsOverride(view);
    if (override) localStorage.setItem(VIEW_AS_STORAGE_KEY, override);
    else localStorage.removeItem(VIEW_AS_STORAGE_KEY);
  } catch {
    // private mode / blocked storage: the view lasts for this page only
  }
}
