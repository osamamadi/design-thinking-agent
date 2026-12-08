"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { he } from "@/i18n/he";
import { page } from "@/components/motion";
import { ErrorState } from "@/components/ui/ErrorState";
import { Logo } from "@/components/ui/Logo";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { AccountBar } from "./AccountBar";
import { ViewAsBanner } from "@/components/shell/ViewAs";
import { FLOW_ORDER, type FlowScreen } from "./routes";
import type { GateState } from "./useFlowGate";

export interface FlowFrameProps {
  screen: FlowScreen;
  /** pending: skeleton card. error: retry card. show: children. */
  gate: GateState;
  width?: "narrow" | "medium" | "wide" | "page";
  onRetry?: () => void;
  children: React.ReactNode;
}

const widths = { narrow: "max-w-md", medium: "max-w-xl", wide: "max-w-3xl", page: "max-w-4xl" };

/** Shell-less screen for the student flow: brand row, the 3-step trail, one card. */
export function FlowFrame({ screen, gate, width = "narrow", onRetry, children }: FlowFrameProps) {
  return (
    <main className="min-h-dvh bg-paper">
      <ViewAsBanner />
      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <span className="flex min-w-0 items-center gap-2.5">
          <Logo />
          <span className="truncate text-sm font-semibold text-ink">
            <bdi>{he.app.name}</bdi>
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <AccountBar />
          <ThemeToggle />
        </span>
      </header>
      <div
        className={cx("mx-auto flex w-full flex-col gap-6 px-4 pb-16 pt-2 sm:pt-8", widths[width])}
      >
        {/* The end screen is not a joining step: no trail there. */}
        {FLOW_ORDER.includes(screen) && <StepTrail current={screen} />}
        <motion.section
          variants={page}
          initial="hidden"
          animate="show"
          className="rounded-xl border border-line bg-surface p-5 shadow-2 sm:p-8"
        >
          {gate === "show" ? (
            children
          ) : gate === "error" ? (
            <ErrorState
              title={he.flow.loadError}
              body={he.common.loadErrorHint}
              onRetry={onRetry ?? (() => window.location.reload())}
            />
          ) : (
            <LoadingRegion label={he.common.loading} className="flex flex-col gap-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="mt-4 h-12 rounded-md" />
            </LoadingRegion>
          )}
        </motion.section>
      </div>
    </main>
  );
}

/** Consent -> workshop -> team. A real sequence, so it is numbered; done steps get a tick. */
function StepTrail({ current }: { current: FlowScreen }) {
  const at = FLOW_ORDER.indexOf(current);
  return (
    <ol aria-label={he.flow.trailLabel} className="flex items-center gap-2">
      {FLOW_ORDER.map((s, i) => {
        const state = i < at ? "done" : i === at ? "current" : "upcoming";
        const stateText = he.flow[state];
        return (
          <li
            key={s}
            aria-current={state === "current" ? "step" : undefined}
            className="flex min-w-0 flex-1 items-center gap-2"
          >
            <span
              aria-hidden
              className={cx(
                "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                state === "done" && "bg-ink text-paper",
                state === "current" && "bg-primary text-on-primary ring-4 ring-primary/20",
                state === "upcoming" && "border-2 border-line text-faint",
              )}
            >
              {state === "done" ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <span
              className={cx(
                "truncate text-sm",
                state === "current" ? "font-semibold text-ink" : "text-muted",
              )}
            >
              <span className="sr-only">
                {he.flow.stepState(he.flow.steps[s], i + 1, FLOW_ORDER.length, stateText)}
              </span>
              <span aria-hidden>{he.flow.steps[s]}</span>
            </span>
            {i < FLOW_ORDER.length - 1 && (
              <span
                aria-hidden
                className={cx(
                  "h-0.5 min-w-4 flex-1 rounded-full",
                  i < at ? "bg-ink/70" : "bg-line",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
