"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { he } from "@/i18n/he";
import type { UserProfile } from "@/lib/types";
import { transition } from "@/components/motion";
import { Skeleton } from "@/components/ui/Skeleton";
import { Drawer } from "./Drawer";
import { ShellContext } from "./ShellContext";
import { Sidebar } from "./Sidebar";
import { ViewAsBanner } from "./ViewAs";

export interface AppShellProps {
  /** null until the route gate opens (the sidebar shows skeletons). */
  user: UserProfile | null;
  /** Current path, for the active navigation item. */
  pathname: string;
  onSignOut: () => void;
  children: React.ReactNode;
}

const COLLAPSE_KEY = "dta.sidebar.collapsed";

/**
 * Sidebar on the inline start (right in RTL). Desktop (lg+): persistent, collapsible to an icon rail.
 * Below lg: a modal drawer opened from the TopBar menu button.
 */
export function AppShell({ user, pathname, onSignOut, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted UI pref after hydration
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      // ignore
    }
  }, []);

  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        // ignore
      }
      return !c;
    });
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const openMenu = useCallback(() => setDrawerOpen(true), []);

  const shared = { user, pathname, onSignOut };
  return (
    <ShellContext.Provider value={{ openMenu }}>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
      >
        {he.shell.skipToContent}
      </a>
      <div className="flex h-dvh overflow-hidden">
        <motion.aside
          aria-label={he.shell.navLabel}
          initial={false}
          animate={{ width: collapsed ? "4.5rem" : "18rem" }}
          transition={transition.base}
          className="hidden shrink-0 overflow-hidden border-e border-line bg-surface lg:block"
        >
          <Sidebar {...shared} mode="desktop" collapsed={collapsed} onToggle={toggle} />
        </motion.aside>
        <main
          id="main"
          tabIndex={-1}
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden outline-none"
        >
          <ViewAsBanner />
          {children}
        </main>
      </div>
      <Drawer open={drawerOpen} onClose={closeDrawer} label={he.shell.navLabel}>
        <Sidebar {...shared} mode="drawer" onToggle={closeDrawer} onNavigate={closeDrawer} />
      </Drawer>
    </ShellContext.Provider>
  );
}

/** Main-column placeholder while auth resolves (the sidebar renders its own skeletons). */
export function PageSkeleton() {
  return (
    <div role="status" aria-label={he.common.loading} className="flex flex-1 flex-col">
      <div className="h-topbar border-b border-line lg:hidden" />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-8 sm:px-8 lg:pt-14">
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}

/** Full-screen placeholder while auth resolves. */
export function ShellSkeleton() {
  return (
    <div role="status" aria-label={he.common.loading} className="flex h-dvh">
      <div className="hidden w-sidebar shrink-0 flex-col gap-4 border-e border-line bg-surface p-4 lg:flex">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-11" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="flex flex-1 flex-col">
        <div className="h-topbar border-b border-line" />
        <div className="mx-auto flex w-full max-w-measure flex-col gap-4 p-6">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-32" />
        </div>
      </div>
    </div>
  );
}
