"use client";

import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen, Plus, X } from "lucide-react";
import { he } from "@/i18n/he";
import type { Conversation, LoadStatus, UserProfile } from "@/lib/types";
import { buttonClasses } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Logo } from "@/components/ui/Logo";
import { cx } from "@/components/ui/cx";
import { ConversationList } from "./ConversationList";
import { ThemeToggle } from "./ThemeToggle";
import { UserCard } from "./UserCard";

export interface SidebarProps {
  user: UserProfile | null;
  conversations: Conversation[];
  conversationsStatus: LoadStatus;
  activeId?: string | null;
  collapsed?: boolean;
  /** Desktop: collapse/expand. Drawer: close. */
  onToggle: () => void;
  mode: "desktop" | "drawer";
  onNavigate?: () => void;
  onSignOut: () => void;
}

export function Sidebar(props: SidebarProps) {
  const {
    user,
    conversations,
    conversationsStatus,
    activeId,
    collapsed,
    onToggle,
    mode,
    onNavigate,
    onSignOut,
  } = props;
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
            href="/"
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

      <div className={cx("px-3 pb-3 pt-1", slim && "px-0 flex justify-center")}>
        {slim ? (
          <Link
            href="/chat"
            aria-label={he.shell.newChat}
            title={he.shell.newChat}
            className={buttonClasses("primary", "md", "size-11 px-0")}
          >
            <Plus aria-hidden className="size-5" />
          </Link>
        ) : (
          <Link
            href="/chat"
            onClick={onNavigate}
            className={buttonClasses("primary", "md", "w-full justify-start")}
          >
            <Plus aria-hidden className="size-5" />
            {he.shell.newChat}
          </Link>
        )}
      </div>

      <nav
        aria-label={he.shell.conversations}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pb-3"
      >
        {!slim && (
          <>
            <h2 className="px-5 pb-2 pt-3 text-xs font-medium text-faint">
              {he.shell.conversations}
            </h2>
            <ConversationList
              conversations={conversations}
              status={conversationsStatus}
              activeId={activeId}
              onNavigate={onNavigate}
              onRetry={() => window.location.reload()}
            />
          </>
        )}
      </nav>

      <div className="shrink-0 border-t border-line">
        <div className={cx("flex px-3 pt-2", slim ? "justify-center px-0" : "justify-end")}>
          <ThemeToggle />
        </div>
        <UserCard user={user} onSignOut={onSignOut} collapsed={slim} />
      </div>
    </div>
  );
}
