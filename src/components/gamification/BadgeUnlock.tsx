"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { he } from "@/i18n/he";
import type { BadgeId } from "@/lib/types";
import { pop, transition } from "@/components/motion";
import { IconButton } from "@/components/ui/IconButton";
import { BadgeSticker } from "./BadgeGrid";
import { Celebration } from "./Celebration";

export interface BadgeUnlockProps {
  /** Newly unlocked badges (from useChat().newBadges). Empty = nothing shown. */
  badges: BadgeId[];
  onDismiss: () => void;
  /** Auto-dismiss after this many ms (0 = stay). */
  autoHideMs?: number;
}

/**
 * Non-blocking toast under the top bar (never over the composer or an inline error) with a short celebration burst.
 * Announced politely; never steals focus from the composer.
 */
export function BadgeUnlock({ badges, onDismiss, autoHideMs = 6000 }: BadgeUnlockProps) {
  const id = badges[0];
  useEffect(() => {
    if (!id || !autoHideMs) return;
    const t = setTimeout(onDismiss, autoHideMs);
    return () => clearTimeout(t);
  }, [id, autoHideMs, onDismiss]);

  return (
    <>
      <Celebration key={id ?? "none"} show={Boolean(id)} />
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(var(--spacing-topbar)+0.75rem)] z-50 flex justify-center px-4"
      >
        <AnimatePresence>
          {id && (
            <motion.div
              key={id}
              initial={{ opacity: 0, y: -24 }}
              animate={{ opacity: 1, y: 0, transition: transition.spring }}
              exit={{ opacity: 0, y: -12, transition: transition.fast }}
              className="pointer-events-auto flex w-full max-w-sm items-center gap-4 rounded-xl border border-line bg-surface p-3 pe-2 shadow-3"
            >
              <motion.span variants={pop} initial="hidden" animate="show">
                <BadgeSticker id={id} locked={false} />
              </motion.span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-primary-ink">{he.gamification.newBadge}</p>
                <p className="font-semibold text-ink">{he.badges[id].name}</p>
                <p className="text-sm text-muted">{he.badges[id].description}</p>
              </div>
              <IconButton aria-label={he.common.close} onClick={onDismiss}>
                <X aria-hidden />
              </IconButton>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
