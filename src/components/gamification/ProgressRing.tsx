"use client";

import { motion } from "framer-motion";
import { he } from "@/i18n/he";
import { transition } from "@/components/motion";
import { Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";

export interface ProgressRingProps {
  /** 0-100 */
  value: number;
  /** What is measured, e.g. "בשיחה הזאת". Used for the accessible name. */
  label: string;
  /** Big text in the centre (defaults to the percentage). */
  center?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** CSS colour for the arc; defaults to marker indigo. */
  color?: string;
  loading?: boolean;
  className?: string;
}

const dims = { sm: { px: 44, stroke: 5 }, md: { px: 88, stroke: 8 }, lg: { px: 132, stroke: 11 } };

/** Arc starts at the top and runs in reading direction (counter-clockwise in RTL via mirror). */
export function ProgressRing({
  value,
  label,
  center,
  size = "md",
  color,
  loading,
  className,
}: ProgressRingProps) {
  const { px, stroke } = dims[size];
  if (loading) {
    return (
      <span
        role="status"
        aria-label={he.common.loading}
        className={cx("inline-block", className)}
        style={{ width: px, height: px }}
      >
        <Skeleton className="size-full rounded-full" />
      </span>
    );
  }
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const r = (px - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-valuetext={he.gamification.ringLabel(label, pct)}
      className={cx("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: px, height: px }}
    >
      <svg
        width={px}
        height={px}
        viewBox={`0 0 ${px} ${px}`}
        className="-rotate-90 rtl:-scale-y-100"
        aria-hidden
      >
        <circle
          cx={px / 2}
          cy={px / 2}
          r={r}
          fill="none"
          stroke="var(--c-surface-2)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={px / 2}
          cy={px / 2}
          r={r}
          fill="none"
          stroke={color ?? "var(--c-primary)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (pct / 100) * c }}
          transition={{ ...transition.slow, duration: 0.7 }}
        />
      </svg>
      {size !== "sm" && (
        <span aria-hidden className="absolute inset-0 grid place-items-center text-center">
          {center ?? (
            <span
              className={cx(
                "font-semibold tabular-nums text-ink",
                size === "lg" ? "text-3xl" : "text-lg",
              )}
            >
              {pct}%
            </span>
          )}
        </span>
      )}
    </div>
  );
}
