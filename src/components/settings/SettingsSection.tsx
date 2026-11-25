import { useId } from "react";
import { cx } from "@/components/ui/cx";

export interface SettingsSectionProps {
  title: string;
  /** Anchor target (e.g. "consent" for /settings#consent). */
  id?: string;
  children: React.ReactNode;
  className?: string;
}

/** A titled block of settings. Sections are separated by rules, not boxed one by one. */
export function SettingsSection({ title, id, children, className }: SettingsSectionProps) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cx("scroll-mt-6 border-t border-line pt-6 first:border-t-0 first:pt-0", className)}
    >
      <h2 id={headingId} tabIndex={-1} className="mb-4 text-lg font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Label/value row for read-only facts. */
export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="text-sm text-muted sm:w-32 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-ink break-anywhere">{children}</dd>
    </div>
  );
}
