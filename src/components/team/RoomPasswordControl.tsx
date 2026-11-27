"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, KeyRound } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";
import { ChangePasswordForm } from "./ChangePasswordForm";

export interface RoomPasswordControlProps {
  onSave: (password: string) => Promise<string | null>;
  /** The room has no password yet (migrated room). */
  first?: boolean;
  /** Start expanded (the "set a password" banner opens it right away). */
  defaultOpen?: boolean;
  className?: string;
}

/** "Change room password" as a disclosure: the form opens in place, under its button. */
export function RoomPasswordControl({
  onSave,
  first,
  defaultOpen = false,
  className,
}: RoomPasswordControlProps) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);

  useEffect(() => {
    if (!open && wasOpen.current) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-form`}
        onClick={() => setOpen(!open)}
        className="-ms-2 inline-flex min-h-11 items-center gap-2 self-start rounded-md px-2 text-sm font-medium text-primary-ink hover:bg-primary-soft"
      >
        <KeyRound aria-hidden className="size-4 rtl:-scale-x-100" />
        {first ? he.team.setPassword : he.team.changePassword}
        <ChevronDown
          aria-hidden
          className={cx("size-4 motion-safe:transition-transform", open && "rotate-180")}
        />
      </button>
      <div id={`${id}-form`} hidden={!open}>
        {open && (
          <ChangePasswordForm
            onSave={onSave}
            first={first}
            autoFocus
            onClose={() => setOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
