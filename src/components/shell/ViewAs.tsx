"use client";

import { Eye } from "lucide-react";
import { he } from "@/i18n/he";
import type { ViewAs } from "@/lib/auth/view-as";
import { useViewAs } from "@/lib/hooks";
import { cx } from "@/components/ui/cx";

const OPTIONS: readonly ViewAs[] = ["admin", "staff", "student"];

/**
 * Sidebar control (real admin only): a radio group styled as a segmented control, so arrow keys
 * move between the options natively. Renders nothing for everyone else.
 */
export function ViewAsSwitcher() {
  const { available, viewAs, setViewAs } = useViewAs();
  if (!available) return null;
  return (
    <fieldset className="mx-3 mb-2 flex flex-col gap-1.5">
      <legend className="mb-1.5 text-xs font-semibold text-muted">{he.viewAs.label}</legend>
      <div className="grid grid-cols-3 gap-1 rounded-md bg-surface-2 p-1">
        {OPTIONS.map((option) => (
          <label
            key={option}
            className={cx(
              "relative flex min-h-9 cursor-pointer items-center justify-center rounded-sm px-1 text-xs",
              "has-focus-visible:outline-2 has-focus-visible:outline-primary",
              viewAs === option
                ? option === "admin"
                  ? "bg-surface font-semibold text-ink shadow-1"
                  : "bg-note font-semibold text-on-note shadow-1"
                : "text-muted hover:text-ink",
            )}
          >
            <input
              type="radio"
              name="view-as"
              value={option}
              checked={viewAs === option}
              onChange={() => setViewAs(option)}
              className="sr-only"
            />
            <span className="truncate">{he.viewAs.options[option]}</span>
          </label>
        ))}
      </div>
      <p className="text-xs leading-snug text-faint">{he.viewAs.hint}</p>
    </fieldset>
  );
}

/**
 * Slim amber strip shown on every screen while the admin views the app as staff/student, with
 * a one-click way back. Renders nothing otherwise.
 */
export function ViewAsBanner({ className }: { className?: string }) {
  const { available, viewAs, setViewAs } = useViewAs();
  if (!available || viewAs === "admin") return null;
  return (
    <div
      role="status"
      aria-label={he.viewAs.bannerLabel}
      className={cx(
        "flex min-h-10 shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-0.5 bg-note px-4 py-1 text-sm text-on-note",
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 font-semibold">
        <Eye aria-hidden className="size-4 shrink-0" />
        <span className="truncate">{he.viewAs.banner(he.viewAs.options[viewAs])}</span>
      </span>
      <button
        type="button"
        onClick={() => setViewAs("admin")}
        className="min-h-8 rounded-sm px-1 underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-on-note"
      >
        {he.viewAs.backToAdmin}
      </button>
    </div>
  );
}
