import { cx } from "./cx";

/** Placeholder block. The pulse is CSS, so prefers-reduced-motion stops it. */
export function Skeleton({ className }: { className?: string }) {
  // Default radius only when the caller sets none (no class merging lib, so avoid conflicts).
  const radius = className?.includes("rounded") ? "" : "rounded-sm";
  return <span aria-hidden className={cx("block animate-pulse bg-surface-2", radius, className)} />;
}

/** Wrap skeletons so screen readers hear one "loading" instead of nothing. */
export function LoadingRegion({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
