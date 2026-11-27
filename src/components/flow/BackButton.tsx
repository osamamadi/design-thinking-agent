"use client";

import { ArrowRight } from "lucide-react";
import { he } from "@/i18n/he";

export interface BackButtonProps {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}

/** The quiet "back" above a flow sub-view (create a room, the rooms list) that returns to the choice. */
export function BackButton({ onClick, disabled, label = he.team.backToChoice }: BackButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="-mb-2 -ms-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium text-muted hover:text-ink disabled:opacity-55"
    >
      {/* "Back" points toward the inline start: right in RTL, left in LTR. */}
      <ArrowRight aria-hidden className="size-4 ltr:-scale-x-100" />
      {label}
    </button>
  );
}
