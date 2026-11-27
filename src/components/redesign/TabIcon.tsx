/**
 * The tab icon the lecturer kept: src/app/icon.svg (the speech bubble with the "?", same as the
 * header Logo and the companion icon), drawn for a given BROWSER theme. icon.svg switches the
 * bubble colour with prefers-color-scheme; here both strips are on screen at once, so the theme
 * is a prop. Colours are the same values as icon.svg. Decorative.
 */
export function BubbleIcon({ size, dark }: { size: number; dark: boolean }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="shrink-0">
      <path
        d="M8 4h24a6 6 0 0 1 6 6v15a6 6 0 0 1-6 6H18l-8 6v-6H8a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6Z"
        fill={dark ? "var(--rd-icon-bubble-dark)" : "var(--rd-icon-bubble)"}
      />
      <path
        d="M15.5 13.5a4.5 4.5 0 1 1 6.4 4.1c-1.2.6-1.9 1.4-1.9 2.7v.7"
        fill="none"
        stroke="var(--rd-icon-mark)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <circle cx="20" cy="25.2" r="2.2" fill="var(--rd-icon-mark)" />
    </svg>
  );
}
