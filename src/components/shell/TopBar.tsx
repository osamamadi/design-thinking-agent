"use client";

import { Menu } from "lucide-react";
import { he } from "@/i18n/he";
import { IconButton } from "@/components/ui/IconButton";
import { cx } from "@/components/ui/cx";
import { useShell } from "./ShellContext";

export interface TopBarProps {
  /** Page title (visually small; the page's own h1 may live elsewhere). */
  title?: React.ReactNode;
  /** Centre slot, e.g. the stage journey bar in chat. */
  children?: React.ReactNode;
  /** Inline-end actions. */
  actions?: React.ReactNode;
  /** Optional second row (chat: the stage strip). */
  bottom?: React.ReactNode;
  className?: string;
}

/** Sticky bar at the top of the main column. The menu button shows only below lg (drawer mode). */
export function TopBar({ title, children, actions, bottom, className }: TopBarProps) {
  const { openMenu } = useShell();
  return (
    <header
      className={cx(
        "sticky top-0 z-20 shrink-0 border-b border-line bg-paper/85 px-2 backdrop-blur-md sm:px-4",
        className,
      )}
    >
      <div className="flex min-h-topbar items-center gap-2">
        <IconButton aria-label={he.shell.openMenu} onClick={openMenu} className="lg:hidden">
          <Menu aria-hidden />
        </IconButton>
        {title && (
          <div className="min-w-0 shrink truncate text-sm font-semibold text-ink">{title}</div>
        )}
        <div className="min-w-0 flex-1">{children}</div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {bottom && <div className="-mt-1.5 pb-1">{bottom}</div>}
    </header>
  );
}
