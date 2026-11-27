"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";

/**
 * Where "our work" lives. md+: a panel at the inline END of the chat (the wall beside the
 * conversation, dotted like the wall). Below md: a bottom sheet over a scrim, with a grab handle.
 * TODO(developer): Phase B keeps useWorkPanel (Escape, focus return, unread, remembered state).
 */
export function WorkPanel({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) closeRef.current?.focus({ preventScroll: true });
  }, [open]);
  if (!open) return null;

  const head = (
    <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-4">
      <h2 id="rd-work-title" className="text-2xl font-bold text-ink">
        {he.artifacts.title}
      </h2>
      <button
        ref={closeRef}
        type="button"
        aria-label={he.artifacts.collapse}
        title={he.artifacts.collapse}
        onClick={onClose}
        className="grid size-11 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
      >
        <X aria-hidden className="size-6" />
      </button>
    </div>
  );

  return (
    <>
      {/* Phones: scrim + bottom sheet */}
      <div aria-hidden onClick={onClose} className="rd-scrim fixed inset-0 z-40 md:hidden" />
      <aside
        aria-labelledby="rd-work-title"
        className={cx(
          "z-50 flex flex-col bg-paper",
          "fixed start-0 end-0 bottom-0 max-h-[86dvh] rounded-t-xl border-t border-line shadow-3",
          "md:static md:inset-auto md:max-h-none md:w-[21rem] md:shrink-0 md:rounded-none md:border-t-0 md:border-s md:shadow-none lg:w-[26rem] xl:w-[28rem]",
        )}
      >
        <span
          aria-hidden
          className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-line md:hidden"
        />
        {head}
        <div className="rd-dots scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-10 pt-2">
          {children}
        </div>
      </aside>
    </>
  );
}
