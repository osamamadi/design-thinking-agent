"use client";

import { useEffect } from "react";

/**
 * Warns before unsaved text is lost: the browser's own prompt on reload / tab close, and a
 * confirm() before in-app links (nav, logo, "back to chat"). Client navigation does not fire
 * `beforeunload`, so link clicks are caught in the capture phase, before Next's <Link> handler.
 * Not covered: the browser's Back button inside the app (no reliable hook in the App Router).
 */
export function useUnsavedGuard(dirty: boolean, message: string) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Older browsers need a value; the text itself is ignored by modern ones.
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab / window
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return; // full page load: beforeunload covers it
      if (url.pathname === window.location.pathname && url.search === window.location.search)
        return; // same page (e.g. a #hash)
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, message]);
}
