// Shared Framer Motion presets. The whole app is wrapped in <MotionConfig reducedMotion="user">,
// so transforms are dropped automatically for users who ask for reduced motion; opacity stays.
// RTL: "forward" in reading order travels toward the inline END, which is the LEFT side in RTL.
// Use `inlineSign(dir)` instead of hardcoding x signs.

import type { Transition, Variants } from "framer-motion";

export type TextDir = "rtl" | "ltr";

export const duration = {
  fast: 0.15,
  base: 0.24,
  slow: 0.36,
  celebrate: 0.6,
} as const;

export const ease = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const transition = {
  fast: { duration: duration.fast, ease: ease.out },
  base: { duration: duration.base, ease: ease.out },
  slow: { duration: duration.slow, ease: ease.out },
  spring: { type: "spring", stiffness: 420, damping: 32, mass: 0.8 },
  pop: { type: "spring", stiffness: 520, damping: 18, mass: 0.7 },
} satisfies Record<string, Transition>;

/** +1 when the inline end is to the right (LTR), -1 when it is to the left (RTL). */
export function inlineSign(dir: TextDir = "rtl"): 1 | -1 {
  return dir === "rtl" ? -1 : 1;
}

/** Read the document direction on the client; defaults to RTL (the app's language). */
export function docDir(): TextDir {
  if (typeof document === "undefined") return "rtl";
  return document.documentElement.dir === "ltr" ? "ltr" : "rtl";
}

export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: transition.base },
  exit: { opacity: 0, transition: transition.fast },
};

/** Route-level page transition: short rise + fade. */
export const page: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: transition.slow },
  exit: { opacity: 0, y: -4, transition: transition.fast },
};

/** Chat message appear. Student bubbles come from the inline start, companion from the end. */
export function messageIn(fromStart: boolean, dir: TextDir = "rtl"): Variants {
  const s = inlineSign(dir);
  return {
    hidden: { opacity: 0, y: 6, x: (fromStart ? -12 : 12) * s },
    show: { opacity: 1, y: 0, x: 0, transition: transition.base },
  };
}

/**
 * Slider: `direction` +1 = next (forward in reading order), -1 = previous.
 * The incoming slide enters from the side the reader is moving toward.
 */
export function slide(dir: TextDir = "rtl"): Variants {
  const s = inlineSign(dir);
  return {
    enter: (direction: number) => ({ opacity: 0, x: `${direction * s * 28}%` }),
    center: { opacity: 1, x: "0%", transition: transition.slow },
    exit: (direction: number) => ({
      opacity: 0,
      x: `${direction * s * -28}%`,
      transition: transition.base,
    }),
  };
}

/** Drawer that lives on the inline START edge (the right in RTL). */
export function drawer(dir: TextDir = "rtl"): Variants {
  const s = inlineSign(dir);
  return {
    hidden: { x: `${-100 * s}%` },
    show: { x: "0%", transition: transition.spring },
    exit: { x: `${-100 * s}%`, transition: transition.base },
  };
}

export const scrim: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: transition.base },
  exit: { opacity: 0, transition: transition.fast },
};

export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: 1, transition: transition.pop },
  exit: { opacity: 0, scale: 0.9, transition: transition.fast },
};

export const stagger = (step = 0.05): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: step } },
});
