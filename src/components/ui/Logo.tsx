import { cx } from "./cx";

/**
 * Brand mark: a marker-indigo speech bubble holding a post-it question mark.
 * Not mirrored for RTL: a mirrored question mark would read as a typo. Decorative.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cx("size-9 shrink-0", className)}>
      <path
        d="M8 4h24a6 6 0 0 1 6 6v15a6 6 0 0 1-6 6H18l-8 6v-6H8a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6Z"
        fill="var(--c-primary)"
      />
      <path
        d="M15.5 13.5a4.5 4.5 0 1 1 6.4 4.1c-1.2.6-1.9 1.4-1.9 2.7v.7"
        fill="none"
        stroke="var(--c-note)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="20" cy="25.2" r="1.9" fill="var(--c-note)" />
    </svg>
  );
}
