import { Logo } from "@/components/ui/Logo";
import { cx } from "@/components/ui/cx";

/** The companion's avatar: the brand bubble on a soft indigo disc. Decorative. */
export function CompanionAvatar({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft",
        className,
      )}
    >
      <Logo className="size-6" />
    </span>
  );
}
