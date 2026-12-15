"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { welcome } from "@/i18n/welcome.he";
import type { SinceItem, WelcomeSummary } from "@/lib/types";
import { scrim, transition } from "@/components/motion";
import { trapTab } from "@/components/shell/Drawer";
import { stageTone } from "@/components/gamification/stages";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { WelcomeChecks } from "./WelcomeChecks";
import { WelcomeStageBar } from "./WelcomeStageBar";
import { nextStepText, sinceLine } from "./text";

export interface WelcomeBackCardProps {
  open: boolean;
  onClose: () => void;
  /** Null until the project is loaded: the card never opens without it. */
  summary: WelcomeSummary | null;
  since: readonly SinceItem[];
}

const noSubscribe = () => () => {};

/**
 * Welcome back: one modal card built from saved data only. Esc, the scrim and "ממשיכים" close it;
 * focus starts on "ממשיכים", Tab stays inside, and focus returns to where it was on close.
 */
export function WelcomeBackCard({ open, onClose, summary, since }: WelcomeBackCardProps) {
  // Portal target exists only in the browser (the chat is a client screen, but SSR still runs).
  const browser = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  if (!browser) return null;
  return createPortal(
    <AnimatePresence>
      {open && summary && (
        <CardBody key="welcome" onClose={onClose} summary={summary} since={since} />
      )}
    </AnimatePresence>,
    document.body,
  );
}

function CardBody({
  onClose,
  summary,
  since,
}: {
  onClose: () => void;
  summary: WelcomeSummary;
  since: readonly SinceItem[];
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const tone = stageTone[summary.stage];
  const sinceText = sinceLine(since);

  useEffect(() => {
    const returnTo = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    main.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panel.current) trapTab(e, panel.current);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      returnTo?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
      <motion.div
        aria-hidden
        onClick={onClose}
        className="fixed inset-0 bg-paper/75 backdrop-blur-[3px]"
        variants={scrim}
        initial="hidden"
        animate="show"
        exit="exit"
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: transition.base }}
        exit={{ opacity: 0, y: 6, transition: transition.fast }}
        className="relative w-full max-w-md overflow-hidden rounded-lg border border-line bg-surface shadow-3"
      >
        {/* Top edge in the current stage colour: the card reads as "this is where you are". */}
        <span aria-hidden className={cx("absolute inset-x-0 top-0 h-1.5", tone.fill)} />

        <div className="flex flex-col gap-6 px-5 pb-5 pt-7 sm:px-7 sm:pb-7">
          <h2 id={titleId} className="text-2xl font-semibold leading-tight text-ink">
            {welcome.title}
          </h2>

          <WelcomeStageBar stage={summary.stage} done={summary.doneStages} />

          <WelcomeChecks checks={summary.checks} />

          <div className="flex flex-col gap-3">
            {sinceText && <p className="text-sm leading-6 text-muted">{sinceText}</p>}
            <p
              className={cx(
                "rounded-md border-s-4 px-4 py-3 text-base leading-7 text-ink",
                tone.soft,
                tone.ring,
              )}
            >
              <strong className={cx("font-semibold", tone.ink)}>{welcome.nextLabel}</strong>{" "}
              {nextStepText(summary.next)}
            </p>
          </div>

          <Button ref={main} size="lg" onClick={onClose} className="min-h-14 w-full text-lg">
            {welcome.continue}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
