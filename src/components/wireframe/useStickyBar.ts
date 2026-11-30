"use client";

import { useCallback, useEffect, useRef } from "react";

/** Space kept between a revealed control and the top of the save bar. */
const GAP = 8;

function scrollParent(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if ((overflowY === "auto" || overflowY === "scroll") && p.scrollHeight > p.clientHeight) {
      return p;
    }
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

/**
 * Scrolls `el` into view, then (if it still sits under the bar, e.g. because its scroll container
 * has bottom padding that scroll margins do not account for) a bit more, in its own scroll
 * container: the page or a side panel.
 */
function revealAbove(el: HTMLElement, bar: HTMLElement) {
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  const overlap = el.getBoundingClientRect().bottom - (bar.getBoundingClientRect().top - GAP);
  if (overlap > 0) scrollParent(el).scrollBy({ top: overlap });
}

/**
 * Keeps keyboard focus visible above the editor's sticky save bar. The bar's height is written to
 * `--wf-bar` on the section (used for scroll-margin and the preview's max height), and a focused
 * control that ends up under the bar is scrolled just enough to clear it. Works in any scroll
 * container (the page or a side panel). `reveal` does the same for a control that stays focused
 * while it moves (after a reorder), where no focus event fires.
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
      if (el.getBoundingClientRect().bottom > barTop - GAP) revealAbove(el, bar);
    };
    section.addEventListener("focusin", onFocus);
    return () => {
      observer.disconnect();
      section.removeEventListener("focusin", onFocus);
    };
  }, []);

  const reveal = useCallback((el: HTMLElement) => {
    const bar = barRef.current;
    if (bar) revealAbove(el, bar);
    else el.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, []);

  return { sectionRef, barRef, reveal };
}
