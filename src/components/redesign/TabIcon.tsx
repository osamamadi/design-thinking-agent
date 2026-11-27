/**
 * Proposed tab icon: a yellow post-it with the marker-indigo question mark of the logo and a
 * folded corner. Yellow reads on light AND dark tab strips (the current indigo bubble nearly
 * disappears on a dark strip at 16px), the ochre edge keeps it from melting into a white tab.
 * Not mirrored for RTL (a mirrored "?" reads as a typo). Decorative.
 */
export function TabIcon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className="shrink-0">
      <path
        d="M5 2.5h22A2.5 2.5 0 0 1 29.5 5v16.5l-8 8H5A2.5 2.5 0 0 1 2.5 27V5A2.5 2.5 0 0 1 5 2.5Z"
        fill="var(--rd-icon-note)"
        stroke="var(--rd-icon-edge)"
        strokeWidth="1.25"
      />
      <path
        d="M29.5 21.5h-5.5a2.5 2.5 0 0 0-2.5 2.5v5.5Z"
        fill="var(--rd-icon-fold)"
        stroke="var(--rd-icon-edge)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M11.2 11.4a4.8 4.8 0 1 1 6.9 4.3c-1.3.6-2.1 1.5-2.1 2.9v.6"
        fill="none"
        stroke="var(--rd-icon-mark)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="24.2" r="2.2" fill="var(--rd-icon-mark)" />
    </svg>
  );
}

/** Today's src/app/icon.svg (indigo bubble), drawn for a given browser theme. */
export function CurrentIcon({ size, dark }: { size: number; dark: boolean }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="shrink-0">
      <path
        d="M8 4h24a6 6 0 0 1 6 6v15a6 6 0 0 1-6 6H18l-8 6v-6H8a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6Z"
        fill={dark ? "var(--rd-icon-old-dark)" : "var(--rd-icon-old)"}
      />
      <path
        d="M15.5 13.5a4.5 4.5 0 1 1 6.4 4.1c-1.2.6-1.9 1.4-1.9 2.7v.7"
        fill="none"
        stroke="var(--rd-icon-old-mark)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <circle cx="20" cy="25.2" r="2.2" fill="var(--rd-icon-old-mark)" />
    </svg>
  );
}
