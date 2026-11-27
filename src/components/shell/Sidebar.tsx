"use client";

import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { he } from "@/i18n/he";
import type { UserProfile } from "@/lib/types";
import { IconButton } from "@/components/ui/IconButton";
import { Logo } from "@/components/ui/Logo";
import { cx } from "@/components/ui/cx";
import { NavLinks, homeHref } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";
import { UserCard } from "./UserCard";
import { ViewAsSwitcher } from "./ViewAs";

export interface SidebarProps {
  user: UserProfile | null;
  pathname: string;
  collapsed?: boolean;
  /** Desktop: collapse/expand. Drawer: close. */
  onToggle: () => void;
  mode: "desktop" | "drawer";
  onNavigate?: () => void;
  onSignOut: () => void;
}

export function Sidebar(props: SidebarProps) {
  const { user, pathname, collapsed, onToggle, mode, onNavigate, onSignOut } = props;
  const slim = mode === "desktop" && collapsed;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cx(
          "flex h-topbar shrink-0 items-center gap-2 px-3",
          slim && "justify-center px-0",
        )}
      >
        {!slim && (
          <Link
            href={homeHref(user?.role ?? null)}
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-1"
          >
            <Logo />
            <span className="truncate text-sm font-semibold text-ink">
              <bdi>{he.app.name}</bdi>
            </span>
          </Link>
        )}
        {mode === "desktop" ? (
          <IconButton
            aria-label={collapsed ? he.shell.expand : he.shell.collapse}
            aria-expanded={!collapsed}
            onClick={onToggle}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden className="rtl:-scale-x-100" />
            ) : (
              <PanelLeftClose aria-hidden className="rtl:-scale-x-100" />
            )}
          </IconButton>
        ) : (
          <IconButton aria-label={he.shell.closeMenu} onClick={onToggle}>
            <X aria-hidden />
          </IconButton>
        )}
      </div>

      <nav
        aria-label={he.shell.pagesLabel}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pb-3 pt-2"
      >
        <NavLinks
          role={user?.role ?? null}
          pathname={pathname}
          slim={!!slim}
          onNavigate={onNavigate}
        />
      </nav>

      <div className="shrink-0 border-t border-line">
        {/* Real admin only (renders nothing otherwise); hidden on the icon rail. */}
        {!slim && user && (
          <div className="pt-3">
            <ViewAsSwitcher />
          </div>
        )}
        <div className={cx("flex px-3 pt-2", slim ? "justify-center px-0" : "justify-end")}>
          <ThemeToggle />
        </div>
        <UserCard user={user} onSignOut={onSignOut} collapsed={slim} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
