"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronsUpDown, FlaskConical, LogOut, Settings } from "lucide-react";
import { he } from "@/i18n/he";
import type { UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { IconButton } from "@/components/ui/IconButton";
import { Popover } from "@/components/ui/Popover";
import { Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";

export interface UserCardProps {
  user: UserProfile | null;
  onSignOut: () => void;
  collapsed?: boolean;
  loading?: boolean;
  /** Closes the drawer after a menu link. */
  onNavigate?: () => void;
}

const itemClass =
  "flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-start text-sm hover:bg-surface-2";

/**
 * Expanded: the whole card opens a small menu above it (research participation, settings, sign out).
 * Icon rail: avatar links to settings, plus the sign-out button (a menu would be clipped by the rail).
 */
export function UserCard({ user, onSignOut, collapsed, loading, onNavigate }: UserCardProps) {
  const [open, setOpen] = useState(false);
  if (loading || !user) {
    return (
      <div className="flex items-center gap-3 p-3" aria-hidden>
        <Skeleton className="size-10 rounded-full" />
        {!collapsed && <Skeleton className="h-3 flex-1" />}
      </div>
    );
  }
  if (collapsed) {
    return (
      <section aria-label={he.shell.userMenu} className="flex flex-col items-center gap-1 p-2">
        <Link
          href="/settings"
          aria-label={he.shell.settings}
          title={user.displayName}
          className="grid size-11 place-items-center rounded-full"
        >
          <Avatar name={user.displayName} src={user.photoURL} seed={user.uid} />
        </Link>
        <IconButton aria-label={he.shell.signOut} onClick={onSignOut}>
          <LogOut aria-hidden className="rtl:-scale-x-100" />
        </IconButton>
      </section>
    );
  }

  const go = () => {
    setOpen(false);
    onNavigate?.();
  };
  const student = user.role === "student";
  return (
    <section aria-label={he.shell.userMenu} className="relative p-2">
      <Popover
        open={open}
        onOpenChange={setOpen}
        label={he.shell.accountMenu}
        side="top"
        anchor="container"
        padded={false}
        rootClassName="w-full"
        className="flex flex-col p-1.5"
        trigger={(p) => (
          <button
            type="button"
            {...p}
            className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-md p-1.5 text-start hover:bg-surface-2 aria-expanded:bg-surface-2"
          >
            <Avatar name={user.displayName} src={user.photoURL} seed={user.uid} />
            <span className="min-w-0 flex-1">
              <span dir="auto" className="block truncate text-start text-sm font-semibold text-ink">
                {user.displayName}
              </span>
              <span dir="ltr" className="block truncate text-end text-xs text-faint">
                {user.email}
              </span>
            </span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-faint" />
            <span className="sr-only">{he.shell.accountMenu}</span>
          </button>
        )}
      >
        {student && (
          <Link href="/settings#consent" onClick={go} className={cx(itemClass, "text-ink")}>
            <FlaskConical aria-hidden className="size-4 text-muted" />
            {he.shell.researchParticipation}
          </Link>
        )}
        <Link href="/settings" onClick={go} className={cx(itemClass, "text-ink")}>
          <Settings aria-hidden className="size-4 text-muted" />
          {he.shell.settings}
        </Link>
        <span aria-hidden className="my-1 h-px bg-line" />
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onSignOut();
          }}
          className={cx(itemClass, "text-danger")}
        >
          <LogOut aria-hidden className="size-4 rtl:-scale-x-100" />
          {he.shell.signOut}
        </button>
      </Popover>
    </section>
  );
}
