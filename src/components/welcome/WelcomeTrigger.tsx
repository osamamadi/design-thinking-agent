"use client";

import { createContext, useContext } from "react";
import { MapPin } from "lucide-react";
import { welcome } from "@/i18n/welcome.he";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tooltip } from "@/components/ui/Tooltip";

export interface WelcomeTriggerValue {
  /** Opens the welcome-back card. */
  reopen: () => void;
  /** False while the summary is not built yet (the button shows a skeleton). */
  ready: boolean;
}

// ChatScreen provides it, ChatHeader reads it, so ChatView (between them) stays untouched.
const WelcomeTriggerContext = createContext<WelcomeTriggerValue | null>(null);

export const WelcomeTriggerProvider = WelcomeTriggerContext.Provider;

/** "איפה אנחנו?" in the chat header: 44px icon button with a tooltip. Nothing without a provider. */
export function WelcomeTriggerButton() {
  const value = useContext(WelcomeTriggerContext);
  if (!value) return null;
  if (!value.ready) {
    return (
      <span className="inline-grid size-11 shrink-0 place-items-center">
        <Skeleton className="size-6 rounded-full" />
      </span>
    );
  }
  return (
    <Tooltip content={welcome.openHint}>
      {(trigger) => (
        <button
          type="button"
          aria-label={welcome.open}
          aria-haspopup="dialog"
          onClick={value.reopen}
          {...trigger}
          className="inline-grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-ink"
        >
          <MapPin aria-hidden className="size-5" />
        </button>
      )}
    </Tooltip>
  );
}
