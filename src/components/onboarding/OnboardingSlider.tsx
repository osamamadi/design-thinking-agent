"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { he } from "@/i18n/he";
import { tutorial } from "@/i18n/tutorial.he";
import { docDir, inlineSign, slide } from "@/components/motion";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { cx } from "@/components/ui/cx";
import { Slide } from "./Slide";
import { slideIllustrations, slideTints } from "./illustrations";

export interface OnboardingSliderProps {
  /**
   * "first": the first-time tutorial (Skip + "start", the caller saves `onboardingCompleted`).
   * "replay": opened again from the app; nothing is saved, the last button goes back to the chat
   * and Escape closes it (the screen around it supplies its own header and close icon).
   */
  mode?: "first" | "replay";
  /** first: Skip and Start. replay: the last button and Escape. */
  onComplete: () => void;
  completing?: boolean;
  error?: string | null;
}

const SWIPE_PX = 60;

/** A modal (the shell drawer, a dialog) owns the keyboard while it is open. */
function modalOpen() {
  return document.querySelector('[aria-modal="true"]') !== null;
}

/**
 * Swipe/drag on touch, arrows + dots on desktop, arrow keys (reading-direction aware).
 * "Next" travels toward the inline end, which is LEFT in RTL.
 */
export function OnboardingSlider(props: OnboardingSliderProps) {
  const { mode = "first", onComplete, completing, error } = props;
  const replay = mode === "replay";
  const slides = tutorial.slides;
  const total = slides.length;
  const [[index, direction], setPos] = useState<[number, number]>([0, 0]);
  const baseId = useId();
  const dir = docDir();
  const last = index === total - 1;

  const go = useCallback(
    (to: number) => {
      if (to < 0 || to >= total) return;
      setPos(([from]) => [to, to > from ? 1 : -1]);
    },
    [total],
  );

  // Arrow keys anywhere on the page (the slider is the screen's content). In RTL, ArrowLeft moves
  // forward. Replay: Escape closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || modalOpen()) return;
      if (replay && e.key === "Escape") {
        e.preventDefault();
        onComplete();
        return;
      }
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input, textarea, select, [contenteditable]")
      )
        return;
      e.preventDefault();
      const forward = (e.key === "ArrowRight") === (dir === "ltr");
      setPos(([from]) => {
        const to = Math.min(total - 1, Math.max(0, from + (forward ? 1 : -1)));
        return to === from ? [from, 0] : [to, to > from ? 1 : -1];
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dir, total, replay, onComplete]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    // Positive = dragged toward the inline end (left in RTL) = back, like swiping right in LTR.
    const moved = info.offset.x * inlineSign(dir);
    if (moved < -SWIPE_PX) go(index + 1);
    else if (moved > SWIPE_PX) go(index - 1);
  };

  const s = slides[index];
  const Illustration = slideIllustrations[index];
  const variants = slide(dir);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={tutorial.regionLabel}
      className={cx(
        "mx-auto flex w-full max-w-5xl flex-col px-4 pb-6 sm:px-8",
        replay ? "min-h-0 flex-1 pt-2" : "min-h-dvh pt-4",
      )}
    >
      {!replay && (
        <header className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Logo className="size-8" />
            <bdi>{he.app.name}</bdi>
          </span>
          {!last && (
            <Button variant="ghost" onClick={onComplete} disabled={completing}>
              {tutorial.skip}
            </Button>
          )}
        </header>
      )}

      <div className="relative flex flex-1 items-center overflow-hidden py-6" aria-live="polite">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={index}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={onDragEnd}
            role="group"
            aria-roledescription="slide"
            aria-labelledby={`${baseId}-h`}
            className="w-full touch-pan-y select-none"
          >
            <Slide
              title={s.title}
              body={s.body}
              illustration={<Illustration />}
              tint={slideTints[index]}
              positionLabel={tutorial.slideOf(index + 1, total)}
              headingId={`${baseId}-h`}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {error && (
        <p role="alert" className="mb-3 text-center text-sm text-danger">
          {error}
        </p>
      )}

      <footer className="flex items-center justify-between gap-2 sm:gap-4">
        {/* A visible "הקודם" like "הבא". Hidden on slide 1 but keeps its place (invisible), so the dots stay centred. */}
        <Button
          size="lg"
          variant="secondary"
          onClick={() => go(index - 1)}
          className={cx("max-sm:hidden", index === 0 && "invisible")}
        >
          <ChevronRight aria-hidden className="size-5 ltr:-scale-x-100" />
          {tutorial.prev}
        </Button>

        <div className="flex min-w-0 items-center">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={tutorial.goTo(i + 1)}
              aria-current={i === index ? "step" : undefined}
              onClick={() => go(i)}
              // 7 dots: 28px each below sm (fits 375px beside the button), 44px from sm.
              className="grid h-11 w-7 place-items-center rounded-full sm:w-11"
            >
              <span
                aria-hidden
                className={cx(
                  "block h-2.5 rounded-full transition-all duration-300 motion-reduce:transition-none",
                  i === index ? "w-7 bg-primary" : "w-2.5 bg-line hover:bg-faint",
                )}
              />
            </button>
          ))}
        </div>

        {last ? (
          <Button
            size="lg"
            onClick={onComplete}
            loading={completing}
            loadingLabel={tutorial.saving}
          >
            {replay ? tutorial.replay.backToChat : tutorial.start}
          </Button>
        ) : (
          <Button size="lg" variant="secondary" onClick={() => go(index + 1)}>
            {tutorial.next}
            <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
          </Button>
        )}
      </footer>
    </section>
  );
}
