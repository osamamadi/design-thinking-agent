"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { tutorial } from "@/i18n/tutorial.he";
import { useAuth } from "@/lib/hooks";
import { AccountBar } from "@/components/flow/AccountBar";
import { OnboardingSlider } from "@/components/onboarding/OnboardingSlider";
import { ShellSkeleton } from "@/components/shell/AppShell";

export function OnboardingScreen() {
  const { status, user, completeOnboarding } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "signed-out") router.replace("/sign-in");
    else if (status === "signed-in" && user?.onboardingCompleted && !saving) router.replace("/");
  }, [status, user, router, saving]);

  const complete = async () => {
    setSaving(true);
    setError(null);
    try {
      await completeOnboarding();
      router.replace("/");
    } catch {
      setError(tutorial.saveError);
      setSaving(false);
    }
  };

  if (status !== "signed-in" || !user || (user.onboardingCompleted && !saving))
    return <ShellSkeleton />;
  return (
    <main>
      {/* No app header here: the signed-in account and a way to sign out stay in the corner. */}
      <div className="fixed end-4 top-3 z-50 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-surface/90 px-3 py-1 shadow-1 backdrop-blur">
        <AccountBar />
      </div>
      <OnboardingSlider mode="first" onComplete={complete} completing={saving} error={error} />
    </main>
  );
}
