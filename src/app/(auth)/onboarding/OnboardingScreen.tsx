"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/i18n/he";
import { useAuth } from "@/lib/hooks";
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
      setError(he.onboarding.saveError);
      setSaving(false);
    }
  };

  if (status !== "signed-in" || !user || (user.onboardingCompleted && !saving))
    return <ShellSkeleton />;
  return (
    <main>
      <OnboardingSlider onComplete={complete} completing={saving} error={error} />
    </main>
  );
}
