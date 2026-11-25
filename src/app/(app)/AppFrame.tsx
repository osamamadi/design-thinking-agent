"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/hooks";
import { useTeamProjectList } from "./useTeamProjectList";
import { AppShell, PageSkeleton } from "@/components/shell/AppShell";

/**
 * Client-side route guard + data for the shell. Presentational parts live in components/shell.
 * The page segment is ALWAYS rendered (Next 16 instant-navigation validation needs it); until auth
 * resolves it is hidden behind a skeleton instead of being dropped.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const { status, user, signOut } = useAuth();
  const { status: listStatus, projects: conversations } = useTeamProjectList();
  const router = useRouter();
  const pathname = usePathname();
  const activeId = pathname.startsWith("/chat/") ? decodeURIComponent(pathname.slice(6)) : null;
  const ready = status === "signed-in" && !!user && user.onboardingCompleted;

  useEffect(() => {
    if (status === "signed-out") router.replace("/sign-in");
    else if (status === "signed-in" && user && !user.onboardingCompleted)
      router.replace("/onboarding");
  }, [status, user, router]);

  return (
    <AppShell
      user={ready ? user : null}
      conversations={ready ? conversations : []}
      conversationsStatus={ready ? listStatus : "loading"}
      activeId={activeId}
      onSignOut={() => void signOut()}
    >
      {!ready && <PageSkeleton />}
      <div className={ready ? "contents" : "hidden"}>{children}</div>
    </AppShell>
  );
}
