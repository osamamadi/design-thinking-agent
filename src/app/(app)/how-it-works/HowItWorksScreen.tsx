"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { tutorial } from "@/i18n/tutorial.he";
import { OnboardingSlider } from "@/components/onboarding/OnboardingSlider";
import { TopBar } from "@/components/shell/TopBar";
import { IconButton } from "@/components/ui/IconButton";

/**
 * The tutorial again, from inside the app (sidebar/drawer item, chat header icon). Nothing is
 * saved here. Loading and the gate's error are the app frame's; the slides are static text, so
 * there is no empty or data-error state of its own.
 */
export function HowItWorksScreen() {
  const router = useRouter();
  const close = useCallback(() => router.push("/chat"), [router]);
  return (
    <>
      <TopBar
        title={<h1 className="text-sm font-semibold">{tutorial.replay.title}</h1>}
        actions={
          <IconButton aria-label={tutorial.replay.close} onClick={close}>
            <X aria-hidden />
          </IconButton>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <OnboardingSlider mode="replay" onComplete={close} />
      </div>
    </>
  );
}
