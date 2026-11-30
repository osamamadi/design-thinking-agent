"use client";

import { useEffect, useId, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PanelLeftClose, X } from "lucide-react";
import { he } from "@/i18n/he";
import { scrim, transition } from "@/components/motion";
import { trapTab } from "@/components/shell/Drawer";
import { IconButton } from "@/components/ui/IconButton";
import {
  BriefPanelSection,
  type BriefPanelSectionProps,
} from "@/components/brief/BriefPanelSection";
import { ArtifactsBoard, type ArtifactsBoardProps } from "./ArtifactsBoard";

type BoardProps = Omit<ArtifactsBoardProps, "audience" | "wide" | "headingLevel">;
/** The brief section at the top of the panel (Phase 5). */
export type PanelBriefProps = Omit<BriefPanelSectionProps, "compact" | "headingLevel">;

export interface WorkSidePanelProps {
  id: string;
  open: boolean;
  onCollapse: () => void;
  board: BoardProps;
  brief?: PanelBriefProps;
}

/** md+: a column on the inline END of the chat (the nav sidebar owns the start). */
export function WorkSidePanel({ id, open, onCollapse, board, brief }: WorkSidePanelProps) {
  const titleId = useId();
  // Width is layout, not a transform, so MotionConfig does not drop it: switch it off ourselves.
  const still = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          id={id}
          aria-labelledby={titleId}
          initial={{ width: 0 }}
          animate={{ width: "20rem", transition: still ? { duration: 0 } : transition.base }}
          exit={{ width: 0, transition: still ? { duration: 0 } : transition.fast }}
          className="hidden shrink-0 overflow-hidden border-s border-line bg-surface md:block"
        >
          <div className="flex h-full w-[20rem] flex-col">
            <PanelHeader
              titleId={titleId}
              closeLabel={he.artifacts.collapse}
              onClose={onCollapse}
              icon={<PanelLeftClose aria-hidden className="ltr:-scale-x-100" />}
            />
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4">
              <PanelBody board={board} brief={brief} />
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export interface WorkSheetProps {
  id: string;
  open: boolean;
  onClose: () => void;
  board: BoardProps;
  brief?: PanelBriefProps;
}

/**
 * Phones: a modal bottom sheet. Focus moves in and is trapped, Escape and the scrim close it,
 * focus returns to the toggle, and the bottom padding clears the home indicator.
 */
export function WorkSheet({ id, open, onClose, board, brief }: WorkSheetProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const returnTo = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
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
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            variants={scrim}
            initial="hidden"
            animate="show"
            exit="exit"
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            id={id}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0, transition: transition.spring }}
            exit={{ y: "100%", transition: transition.base }}
            className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-xl bg-surface pb-[env(safe-area-inset-bottom)] shadow-3 outline-none"
          >
            <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line" />
            <PanelHeader
              titleId={titleId}
              closeLabel={he.artifacts.close}
              onClose={onClose}
              icon={<X aria-hidden />}
            />
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-4">
              <PanelBody board={board} brief={brief} />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** The brief first (what the team knows about the customer), then the wall of saved work. */
function PanelBody({ board, brief }: { board: BoardProps; brief?: PanelBriefProps }) {
  return (
    <div className="flex flex-col gap-7">
      {brief && (
        <div className="border-b border-line pb-7">
          <BriefPanelSection {...brief} compact />
        </div>
      )}
      <ArtifactsBoard {...board} audience="team" />
    </div>
  );
}

function PanelHeader({
  titleId,
  closeLabel,
  onClose,
  icon,
}: {
  titleId: string;
  closeLabel: string;
  onClose: () => void;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-start gap-2 border-b border-line ps-4 pe-1.5 pt-1.5 pb-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-2">
        <h2 id={titleId} className="text-base font-semibold text-ink">
          {he.artifacts.title}
        </h2>
        <p className="text-xs text-muted">{he.artifacts.readOnlyHint}</p>
      </div>
      <IconButton aria-label={closeLabel} onClick={onClose}>
        {icon}
      </IconButton>
    </div>
  );
}
