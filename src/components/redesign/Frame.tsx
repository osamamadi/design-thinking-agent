"use client";

import { motion } from "framer-motion";
import { he } from "@/i18n/he";
import { page } from "@/components/motion";
import { AnimatedBackground } from "@/components/auth/AnimatedBackground";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { Logo } from "@/components/ui/Logo";
import { cx } from "@/components/ui/cx";

/**
 * The wall behind every screen. `notes`: the login page's drifting sticky notes (student flow
 * screens). Without it only the dot grid, so working screens (chat, admin) stay calm.
 */
export function Wall({ notes = false, className }: { notes?: boolean; className?: string }) {
  if (notes) return <AnimatedBackground className={className} />;
  return (
    <div
      aria-hidden
      className={cx("rd-dots pointer-events-none absolute inset-0 opacity-60", className)}
    />
  );
}

/** Brand row: logo + name at the start, anything + the theme toggle at the end. */
export function BrandBar({
  children,
  end,
  className,
}: {
  /** Replaces the app name (e.g. a back link or the admin title). */
  children?: React.ReactNode;
  end?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cx(
        "relative z-10 flex items-center justify-between gap-3 px-4 py-3 sm:px-6",
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        <Logo className="size-10" />
        {children ?? (
          <span className="truncate text-base font-semibold text-ink">
            <bdi>{he.app.name}</bdi>
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {end}
        <ThemeToggle />
      </span>
    </header>
  );
}

const widths = { narrow: "max-w-lg", medium: "max-w-2xl", wide: "max-w-5xl" };

/**
 * THE sheet: one big paper card per screen, like the login card (rounded-xl, line border,
 * shadow-3, generous padding). It rises once on load; that is the page's only entrance motion.
 */
export function Sheet({
  children,
  width = "narrow",
  className,
  as = "section",
  labelledBy,
  flush = false,
}: {
  children: React.ReactNode;
  width?: keyof typeof widths;
  /** No padding: rows run edge to edge (lists). */
  flush?: boolean;
  className?: string;
  as?: "section" | "div";
  labelledBy?: string;
}) {
  const Tag = as === "section" ? motion.section : motion.div;
  return (
    <Tag
      variants={page}
      initial="hidden"
      animate="show"
      aria-labelledby={labelledBy}
      className={cx(
        "relative mx-auto w-full rounded-xl border border-line bg-surface/95 shadow-3 backdrop-blur",
        flush ? "overflow-hidden" : "p-6 sm:p-10",
        widths[width],
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Screen title: very large and bold, like the login title. */
export function Title({
  id,
  children,
  className,
}: {
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h1
      id={id}
      className={cx(
        "text-3xl font-bold leading-[1.1] tracking-tight text-ink text-balance sm:text-4xl",
        className,
      )}
    >
      {children}
    </h1>
  );
}

/** Calm lede under a title. */
export function Lede({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx("text-lg text-muted text-balance", className)}>{children}</p>;
}
