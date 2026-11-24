"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { duration } from "@/components/motion";

export interface CelebrationProps {
  show: boolean;
  /** Called when the burst has finished (about 0.9s). */
  onDone?: () => void;
}

// Deterministic "sticky notes" thrown outward: angle, distance, colour, rotation.
const PIECES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1);
  const dist = 90 + ((i * 37) % 60);
  const colors = [
    "--c-empathy",
    "--c-define",
    "--c-diverge",
    "--c-converge",
    "--c-prototype",
    "--c-test",
  ];
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    rotate: ((i * 53) % 90) - 45,
    color: `var(${colors[i % colors.length]})`,
    square: i % 3 !== 0,
  };
});

/**
 * Short, tasteful burst of stage-coloured paper pieces. Decorative only (aria-hidden):
 * the accessible announcement lives in BadgeUnlock / the caller.
 * Reduced motion: nothing moves; a single soft flash of the ring instead.
 */
export function Celebration({ show, onDone }: CelebrationProps) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => onDone?.(), 900);
    return () => clearTimeout(t);
  }, [show, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[60] grid place-items-center"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: duration.fast } }}
        >
          <motion.span
            className="absolute size-24 rounded-full border-4 border-note"
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: reduce ? 1 : 2.4, opacity: 0 }}
            transition={{ duration: duration.celebrate, ease: "easeOut" }}
          />
          {!reduce &&
            PIECES.map((p, i) => (
              <motion.span
                key={i}
                className={
                  p.square ? "absolute size-3 rounded-[2px]" : "absolute h-1.5 w-4 rounded-full"
                }
                style={{ background: p.color }}
                initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
                animate={{ x: p.x, y: p.y + 30, opacity: 0, rotate: p.rotate * 3, scale: 1 }}
                transition={{ duration: 0.8, ease: [0.2, 0.8, 0.4, 1], delay: (i % 4) * 0.02 }}
              />
            ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
