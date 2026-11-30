"use client";

import { Check, ChevronDown, Minus } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";

/** A disclosure under a room row ("move and remove", "reset password"); sits above the row link. */
export function RowToggle(props: {
  open: boolean;
  controls: string;
  onClick: () => void;
  label: string;
  openLabel: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-controls={props.controls}
      onClick={props.onClick}
      className="relative z-10 inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary-ink hover:bg-primary-soft"
    >
      {props.open ? props.openLabel : props.label}
      <ChevronDown
        aria-hidden
        className={cx("size-4 motion-safe:transition-transform", props.open && "rotate-180")}
      />
    </button>
  );
}

export function Members({ names }: { names: string[] }) {
  if (names.length === 0) return <p className="mt-1 text-sm text-faint">{he.admin.noMembers}</p>;
  return (
    <ul
      aria-label={he.admin.teamCols.members}
      className="mt-1 flex flex-wrap gap-x-1 text-sm text-muted"
    >
      {names.map((n, i) => (
        <li key={`${n}-${i}`} className="break-anywhere">
          <bdi>{n}</bdi>
          {i < names.length - 1 && ","}
        </li>
      ))}
    </ul>
  );
}

/** Shortcut requests are a signal worth noticing: non-zero gets the define (orange) ink. */
export function Shortcuts({ n }: { n: number }) {
  return (
    <span
      className={cx("tabular-nums", n > 0 ? "font-semibold text-stage-define-ink" : "text-faint")}
    >
      {n}
    </span>
  );
}

export function Persona({ saved }: { saved: boolean }) {
  return saved ? (
    <span className="inline-flex items-center gap-1 text-stage-empathy-ink">
      <Check aria-hidden className="size-4" />
      {he.admin.personaYes}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-faint">
      <Minus aria-hidden className="size-4" />
      {he.admin.personaNo}
    </span>
  );
}

export function Fact({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-xs text-faint">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
