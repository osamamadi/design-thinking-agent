"use client";

import { LogOut } from "lucide-react";
import { he } from "@/i18n/he";
import type { UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";

export interface UserCardProps {
  user: UserProfile | null;
  onSignOut: () => void;
  collapsed?: boolean;
  loading?: boolean;
}

export function UserCard({ user, onSignOut, collapsed, loading }: UserCardProps) {
  if (loading || !user) {
    return (
      <div className="flex items-center gap-3 p-3" aria-hidden>
        <Skeleton className="size-10 rounded-full" />
        {!collapsed && <Skeleton className="h-3 flex-1" />}
      </div>
    );
  }
  return (
    <section
      aria-label={he.shell.userMenu}
      className={cx("flex items-center gap-3 p-3", collapsed && "flex-col gap-1 px-1")}
    >
      <Avatar name={user.displayName} src={user.photoURL} />
      {!collapsed && (
        <div className="min-w-0 flex-1">
          <p dir="auto" className="truncate text-start text-sm font-semibold text-ink">
            {user.displayName}
          </p>
          <p dir="ltr" className="truncate text-end text-xs text-faint">
            {user.email}
          </p>
        </div>
      )}
      <IconButton aria-label={he.shell.signOut} onClick={onSignOut}>
        <LogOut aria-hidden className="rtl:-scale-x-100" />
      </IconButton>
    </section>
  );
}
