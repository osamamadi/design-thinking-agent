"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/i18n/he";
import { useAuth } from "@/lib/hooks";
import { AnimatedBackground } from "@/components/auth/AnimatedBackground";
import { SignInCard } from "@/components/auth/SignInCard";
import { ThemeToggle } from "@/components/shell/ThemeToggle";

export function SignInScreen() {
  const { status, user, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Signed-in users never stay here.
  useEffect(() => {
    if (status === "signed-in" && user)
      router.replace(user.onboardingCompleted ? "/" : "/onboarding");
  }, [status, user, router]);

  const onSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      // TODO(developer): map popup-closed / network errors to specific copy if wanted.
      setError(he.auth.signInError);
    } finally {
      setBusy(false);
    }
  };

  const phase =
    status === "loading"
      ? "checking"
      : status === "signed-in"
        ? "redirecting"
        : busy
          ? "signing-in"
          : "idle";
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <AnimatedBackground />
      <div className="absolute end-3 top-3 z-10">
        <ThemeToggle />
      </div>
      <SignInCard onSignIn={onSignIn} phase={phase} error={error} />
    </main>
  );
}
