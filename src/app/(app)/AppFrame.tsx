"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, useConversations } from "@/lib/hooks";
import { AppShell, ShellSkeleton } from "@/components/shell/AppShell";

/** Client-side route guard + data for the shell. Presentational parts live in components/shell. */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const { status, user, signOut } = useAuth();
  const { status: listStatus, conversations } = useConversations();
  const router = useRouter();
  const pathname = usePathname();
  const activeId = pathname.startsWith("/chat/") ? decodeURIComponent(pathname.slice(6)) : null;

  useEffect(() => {
    if (status === "signed-out") router.replace("/sign-in");
    else if (status === "signed-in" && user && !user.onboardingCompleted) router.replace("/onboarding");
  }, [status, user, router]);

  if (status !== "signed-in" || !user || !user.onboardingCompleted) return <ShellSkeleton />;

  return (
    <AppShell
      user={user}
      conversations={conversations}
      conversationsStatus={listStatus}
      activeId={activeId}
      onSignOut={() => void signOut()}
    >
      {children}
    </AppShell>
  );
}
