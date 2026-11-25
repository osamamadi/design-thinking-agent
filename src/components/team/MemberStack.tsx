import { he } from "@/i18n/he";
import type { TeamMember } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";

export interface MemberStackProps {
  members: TeamMember[];
  /** Avatars shown before the "+N" disc. */
  max?: number;
  size?: "xs" | "sm";
  /** Ring colour that separates overlapping discs; match the background behind the stack. */
  ringClass?: string;
  className?: string;
}

/**
 * Overlapping avatars, first member at the inline start. Decorative: callers pair it with the
 * names (visible list or the accessible name of the button that holds it).
 */
export function MemberStack({
  members,
  max = 4,
  size = "sm",
  ringClass = "ring-paper",
  className,
}: MemberStackProps) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  const overlap = size === "xs" ? "-ms-1.5" : "-ms-2.5";
  return (
    <span aria-hidden className={cx("flex shrink-0 items-center", className)}>
      {shown.map((m, i) => (
        <Avatar
          key={m.uid}
          name={m.name}
          src={m.photoURL}
          seed={m.uid}
          size={size}
          className={cx("ring-2", ringClass, i > 0 && overlap)}
        />
      ))}
      {extra > 0 && (
        <span
          title={he.team.moreMembers(extra)}
          className={cx(
            "grid shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-muted ring-2",
            ringClass,
            overlap,
            size === "xs" ? "size-6" : "size-8",
          )}
        >
          <bdi dir="ltr">+{extra}</bdi>
        </span>
      )}
    </span>
  );
}

/** "דנה" -> first word of a display name, for compact labels. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}
