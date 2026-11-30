"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps keyboard focus visible above the editor's sticky save bar. The bar's height is written to
 * `--wf-bar` on the section (used for scroll-margin and the preview's max height), and a focused
 * control that ends up under the bar is scrolled just enough to clear it. Works in any scroll
 * container (the page or a side panel), because scrollIntoView finds the right one.
 */
export function useStickyBar<S extends HTMLElement, B extends HTMLElement>() {
  const sectionRef = useRef<S>(null);
  const barRef = useRef<B>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const bar = barRef.current;
    if (!section || !bar) return;

    const measure = () => section.style.setProperty("--wf-bar", `${bar.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);

    const onFocus = (e: FocusEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || bar.contains(el)) return;
      const barTop = bar.getBoundingClientRect().top;
      if (el.getBoundingClientRect().bottom > barTop - 8) el.scrollIntoView({ block: "nearest" });
    };
    section.addEventListener("focusin", onFocus);
    return () => {
      observer.disconnect();
      section.removeEventListener("focusin", onFocus);
    };
  }, []);

  return { sectionRef, barRef };
}
