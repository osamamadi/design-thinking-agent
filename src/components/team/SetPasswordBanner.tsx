"use client";

import { useId, useState } from "react";
import { KeyRound } from "lucide-react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";
import { ChangePasswordForm } from "./ChangePasswordForm";

export interface SetPasswordBannerProps {
  /** From the team listener: the banner leaves once a member set one (unless this form is open). */
  passwordSet: boolean;
  onSave: (password: string) => Promise<string | null>;
}

/**
 * Over the chat while a migrated room has no password: nobody can join until a member sets one.
 * The form opens inside the banner; after saving it stays until "close", so the new password can
 * still be copied even though `passwordSet` already turned true.
 */
export function SetPasswordBanner({ passwordSet, onSave }: SetPasswordBannerProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  if (passwordSet && !open) return null;

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="shrink-0 border-b border-line bg-surface px-4 py-3 sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-measure items-start gap-3">
        <span
          aria-hidden
          className="mt-0.5 grid size-9 shrink-0 rotate-[-4deg] place-items-center rounded-sm bg-note text-on-note shadow-note motion-reduce:rotate-0"
        >
          <KeyRound className="size-4 rtl:-scale-x-100" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 id={`${id}-title`} className="text-sm font-semibold text-ink text-pretty">
              {he.team.bannerTitle}
            </h2>
            {!open && <p className="text-sm text-muted text-pretty">{he.team.bannerBody}</p>}
          </div>
          {open ? (
            <div className="w-full max-w-md">
              <ChangePasswordForm first autoFocus onSave={onSave} onClose={() => setOpen(false)} />
            </div>
          ) : (
            <Button variant="secondary" className="self-start" onClick={() => setOpen(true)}>
              {he.team.setPassword}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
