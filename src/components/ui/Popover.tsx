"use client";

import { useEffect, useId, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { transition } from "@/components/motion";
import { cx } from "./cx";

export interface PopoverTriggerProps {
  ref: React.RefObject<HTMLButtonElement | null>;
  "aria-expanded": boolean;
  "aria-controls": string;
  "aria-haspopup": "dialog";
  onClick: () => void;
}

export interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: (props: PopoverTriggerProps) => React.ReactNode;
  /** Accessible name of the panel (or pass labelledBy). */
  label?: string;
  labelledBy?: string;
  /** Which inline edge of the trigger the panel lines up with. */
  align?: "start" | "end";
  /**
   * trigger: panel lines up with the trigger. container: with the nearest positioned ancestor
   * (use on narrow bars so the panel never runs past the screen edge).
   */
  anchor?: "trigger" | "container";
  /** Open below (default) or above the trigger (e.g. at the bottom of the sidebar). */
  side?: "bottom" | "top";
  /** Extra classes for the wrapper (e.g. min-w-0 so a long trigger can truncate). */
  rootClassName?: string;
  /** Default padding; turn off when the content lays out its own edges. */
  padded?: boolean;
  className?: string;
  children: React.ReactNode;
}

const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * Small non-modal dialog under a trigger. Opens on click, closes on Escape (focus returns to the
 * trigger) or a pointer down outside. Focus moves to the first focusable element inside on open.
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  label,
  labelledBy,
  align = "start",
  anchor = "trigger",
  side = "bottom",
  rootClassName,
  padded = true,
  className,
  children,
}: PopoverProps) {
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Latest callback without re-running the open effect (which would move focus again).
  const change = useRef(onOpenChange);
  useEffect(() => {
    change.current = onOpenChange;
  });

  useEffect(() => {
    if (!open) return;
    const first = panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) change.current(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      change.current(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span
      ref={root}
      className={cx("inline-flex", anchor === "trigger" && "relative", rootClassName)}
    >
      {trigger({
        ref: button,
        "aria-expanded": open,
        "aria-controls": id,
        "aria-haspopup": "dialog",
        onClick: () => onOpenChange(!open),
      })}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            id={id}
            role="dialog"
            aria-label={labelledBy ? undefined : label}
            aria-labelledby={labelledBy}
            tabIndex={-1}
            initial={{ opacity: 0, y: side === "top" ? 6 : -6 }}
            animate={{ opacity: 1, y: 0, transition: transition.fast }}
            exit={{ opacity: 0, y: side === "top" ? 4 : -4, transition: { duration: 0.1 } }}
            className={cx(
              side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
              "absolute z-40 rounded-md border border-line bg-surface text-start shadow-3",
              anchor === "trigger" ? "w-[min(20rem,calc(100vw-2rem))]" : "w-[min(20rem,100%)]",
              "focus-visible:outline-none",
              padded && "p-3",
              align === "start" ? "start-0" : "end-0",
              className,
            )}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}
