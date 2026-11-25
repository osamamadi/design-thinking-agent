import { cx } from "./cx";

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  /** Stable id (uid): picks one of the stage tints so teammates are told apart. Omit for note yellow. */
  seed?: string;
  className?: string;
}

// Soft stage tint + its ink (all >= 4.5:1). Static strings so Tailwind sees them.
const TINTS = [
  "bg-stage-empathy-soft text-stage-empathy-ink",
  "bg-stage-prototype-soft text-stage-prototype-ink",
  "bg-stage-converge-soft text-stage-converge-ink",
  "bg-stage-test-soft text-stage-test-ink",
  "bg-stage-define-soft text-stage-define-ink",
  "bg-stage-diverge-soft text-stage-diverge-ink",
];

function tint(seed: string | undefined): string {
  if (!seed) return "bg-note text-on-note";
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

const sizes = {
  xs: "size-6 text-[0.625rem]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
};

function initials(name: string): string {
  const parts = name
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
}

/** Photo when available, otherwise initials on a tinted disc. Decorative: pair with a visible name. */
export function Avatar({ name, src, size = "md", seed, className }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={cx(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold",
        tint(seed),
        sizes[size],
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote Google avatar, tiny, no optimisation needed
        <img src={src} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
