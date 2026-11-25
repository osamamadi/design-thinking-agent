"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { he } from "@/i18n/he";
import { useAuth, useStudentFlow, useViewAs } from "@/lib/hooks";
import { pathForStep } from "@/components/flow/routes";
import { ErrorState } from "@/components/ui/ErrorState";
import { AppShell, PageSkeleton } from "@/components/shell/AppShell";

/**
 * Client-side route gate for the app shell (student only; staff/admin are always "ready"):
 * signed out -> /sign-in, onboarding -> /onboarding, then the student flow (consent -> /consent,
 * workshop -> /join, team -> /team). The page segment is ALWAYS rendered (Next 16 instant-navigation
 * validation needs it); until the gate opens it is hidden behind a skeleton instead of being dropped.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const { status, user, signOut } = useAuth();
  const flow = useStudentFlow();
  const { viewAs } = useViewAs();
  const router = useRouter();
  const pathname = usePathname();
  const onboarded = status === "signed-in" && !!user && user.onboardingCompleted;
  const flowKnown = onboarded && flow.status === "ready";
  const ready = flowKnown && flow.step === "ready";
  const gateError = onboarded && flow.status === "error";

  useEffect(() => {
    if (status === "signed-out") router.replace("/sign-in");
    else if (status === "signed-in" && user && !user.onboardingCompleted)
      router.replace("/onboarding");
    else if (flowKnown && flow.step !== "ready") router.replace(pathForStep(flow.step));
  }, [status, user, flowKnown, flow.step, router]);

  return (
    <AppShell user={ready ? user : null} pathname={pathname} onSignOut={() => void signOut()}>
      {gateError ? (
        <ErrorState
          className="flex-1 px-4"
          title={he.shell.gateError}
          body={he.common.loadErrorHint}
          onRetry={() => window.location.reload()}
        />
      ) : (
        !ready && <PageSkeleton />
      )}
      {/* Keyed by the "view as" choice: a switch remounts the page, so no hook keeps data (or
          polls) from the previous view. */}
      <div key={viewAs} className={ready ? "contents" : "hidden"}>
        {children}
      </div>
    </AppShell>
  );
}
