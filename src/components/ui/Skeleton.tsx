import { cx } from "./cx";

/** Placeholder block. The pulse is CSS, so prefers-reduced-motion stops it. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("block animate-pulse rounded-sm bg-surface-2", className)} />;
}

/** Wrap skeletons so screen readers hear one "loading" instead of nothing. */
export function LoadingRegion({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
