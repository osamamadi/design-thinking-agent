"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { transition } from "@/components/motion";
import { cx } from "./cx";

const VIEWPORT_MARGIN = 8;

/**
 * Nudges the tooltip sideways when its centred position would leave the screen (375px phones,
 * triggers near an edge). The shift is a measured pixel offset applied as an inline margin.
 */
function keepInViewport(node: HTMLElement | null) {
  if (!node) return;
  node.style.marginInlineStart = "0px";
  const rect = node.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  let shift = 0; // positive = move right on screen
  if (rect.left < VIEWPORT_MARGIN) shift = VIEWPORT_MARGIN - rect.left;
  else if (rect.right > width - VIEWPORT_MARGIN) shift = width - VIEWPORT_MARGIN - rect.right;
  // The box is anchored at its inline start, so a positive margin moves it toward inline end.
  const rtl = getComputedStyle(node).direction === "rtl";
  node.style.marginInlineStart = `${rtl ? -shift : shift}px`;
}

export interface TooltipProps {
  content: React.ReactNode;
  /** Render the trigger; spread the props onto the focusable element. */
  children: (trigger: { "aria-describedby": string | undefined }) => React.ReactNode;
  side?: "top" | "bottom";
  className?: string;
}

/**
 * Hover + focus tooltip, dismissable with Escape (WCAG 1.4.13). Text only, never interactive content.
 * Positioned centred on the trigger; long text wraps within 16rem.
 */
export function Tooltip({ content, children, side = "bottom", className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className={cx("relative inline-flex", className)}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      {children({ "aria-describedby": open ? id : undefined })}
      <AnimatePresence>
        {open && (
          <motion.span
            id={id}
            ref={keepInViewport}
            role="tooltip"
            initial={{ opacity: 0, y: side === "top" ? 4 : -4 }}
            animate={{ opacity: 1, y: 0, transition: transition.fast }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className={cx(
              "pointer-events-none absolute start-1/2 z-50 w-max max-w-64 rounded-sm bg-ink px-3 py-2",
              "text-start text-xs leading-5 text-paper shadow-3 rtl:translate-x-1/2 ltr:-translate-x-1/2",
              side === "top" ? "bottom-full mb-2" : "top-full mt-2",
            )}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
