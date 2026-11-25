"use client";

import { useAuth } from "@/lib/hooks";
import { TopBar } from "@/components/shell/TopBar";
import { NotFoundView } from "@/components/ui/NotFoundView";

/** The 404 screen inside the shell (also used when the server answers `not_found`). */
export function AdminNotFound() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopBar className="lg:hidden" />
      <NotFoundView />
    </div>
  );
}

/**
 * Role check BEFORE anything fetches: students (and the signed-out moment before AppFrame
 * redirects) never mount the screen, so no admin request leaves their browser.
 * `children` receives whether the caller may change things (admin) or only look (staff).
 */
export function AdminGate({ children }: { children: (canManage: boolean) => React.ReactNode }) {
  const { user } = useAuth();
  // AppFrame keeps this page hidden behind its skeleton until the user is known.
  if (!user) return null;
  if (user.role !== "admin" && user.role !== "staff") return <AdminNotFound />;
  return <>{children(user.role === "admin")}</>;
}
