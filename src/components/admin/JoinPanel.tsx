"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { he } from "@/i18n/he";
import type { WorkshopStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";

export interface JoinPanelProps {
  joinCode: string;
  status: WorkshopStatus;
  /** Shown on the projector in full screen, so the room knows which workshop it is. */
  workshopName?: string;
  className?: string;
}

const noSubscribe = () => () => {};
/** The origin exists only in the browser: null on the server and during hydration, then the URL. */
function useOrigin(): string | null {
  return useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => null,
  );
}

const subscribeFullscreen = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};

/**
 * What the lecturer projects: the 6-digit join code on a high-contrast slab, big enough to read
 * from the back row (two groups of three, tabular digits), and the /join/<code> link in smaller
 * LTR text with a copy button. Each appears once on the screen. "Full screen" fills the
 * projector with just this panel.
 */
export function JoinPanel({ joinCode, status, workshopName, className }: JoinPanelProps) {
  const origin = useOrigin();
  const id = useId();
  const [fsError, setFsError] = useState(false);
  const fullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement?.id === id,
    () => false,
  );
  const url = origin ? `${origin}/join/${joinCode}` : null;
  const p = he.admin.joinPanel;
  const closed = status === "closed";
  const groups = [joinCode.slice(0, 3), joinCode.slice(3)];

  const toggleFullscreen = () => {
    if (fullscreen) return void document.exitFullscreen().catch(() => undefined);
    const el = document.getElementById(id);
    if (!el?.requestFullscreen) return setFsError(true);
    el.requestFullscreen().catch(() => setFsError(true));
  };

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cx(
        "flex flex-col gap-6 rounded-xl border border-line bg-surface px-4 py-6 shadow-1 sm:px-8 sm:py-8",
        "[&:fullscreen]:justify-center [&:fullscreen]:overflow-auto [&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:px-[5vw]",
        className,
      )}
    >
      <div className="flex w-full flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id={`${id}-title`}
            className={cx("font-semibold text-ink", fullscreen ? "text-4xl" : "text-xl")}
          >
            {p.title}
            {fullscreen && workshopName && (
              <span
                dir={textDir(workshopName)}
                className="mt-2 block text-2xl font-medium text-muted break-anywhere"
              >
                {workshopName}
              </span>
            )}
          </h2>
          {!fullscreen && <p className="max-w-prose text-sm text-muted">{p.body}</p>}
        </div>
        {!fsError && (
          <Button variant="secondary" onClick={toggleFullscreen}>
            {fullscreen ? (
              <Minimize2 aria-hidden className="size-4" />
            ) : (
              <Maximize2 aria-hidden className="size-4" />
            )}
            {fullscreen ? p.exitFullscreen : p.fullscreen}
          </Button>
        )}
      </div>

      {closed && (
        <p
          role="status"
          className={cx(
            "rounded-md bg-danger-soft px-3 py-2 text-ink",
            fullscreen ? "text-2xl" : "text-sm",
          )}
        >
          {p.closedNote}
        </p>
      )}

      {/* The slab: ink on paper inverted (dark plum / near-white), the highest contrast in both
          themes. Closed: a sunken dashed slab, the code struck through in muted text, and a
          "closed" badge. Inactive by shape and label, not by low contrast (no opacity): muted on
          surface-2 is 5.9:1 light / 7.1:1 dark, the badge danger on danger-soft 5.4:1 / 6.8:1. */}
      <div
        className={cx(
          "flex flex-col items-center gap-3 rounded-lg px-4",
          closed ? "border-2 border-dashed border-line bg-surface-2 text-muted" : "bg-ink text-paper",
          fullscreen ? "py-[6vh]" : "py-8 sm:py-10",
        )}
      >
        <span
          className={cx(
            "flex flex-wrap items-center justify-center gap-2",
            !closed && "text-paper/75",
            fullscreen ? "text-3xl" : "text-sm sm:text-base",
          )}
        >
          {he.admin.joinCode}
          {closed && (
            <span className="rounded-full bg-danger-soft px-2.5 py-0.5 font-semibold text-danger">
              {p.closedBadge}
            </span>
          )}
        </span>
        <span className="sr-only">{p.codeSr(joinCode.split("").join(" "))}</span>
        <p
          dir="ltr"
          className={cx(
            "flex select-all gap-[0.35em] font-bold leading-none tabular-nums tracking-[0.06em]",
            fullscreen ? "text-[min(19vw,36vh)]" : "text-[clamp(3.25rem,15vw,9.5rem)]",
          )}
        >
          {groups.map((g, i) => (
            <span key={i} aria-hidden className={cx(closed && "line-through decoration-[0.06em]")}>
              {g}
            </span>
          ))}
        </p>
      </div>

      <div className="flex flex-col items-center gap-3 text-center">
        <span className={cx("text-faint", fullscreen ? "text-xl" : "text-xs")}>{p.link}</span>
        {url ? (
          <p
            dir="ltr"
            className={cx(
              "select-all font-medium text-ink break-anywhere",
              fullscreen ? "text-[min(4vw,3rem)]" : "text-base sm:text-xl",
            )}
          >
            {url}
          </p>
        ) : (
          <span role="status" className="block">
            <span className="sr-only">{p.preparing}</span>
            <span
              aria-hidden
              className="block h-6 w-72 max-w-full animate-pulse rounded-sm bg-surface-2"
            />
          </span>
        )}
        {url && !fullscreen && (
          <CopyButton
            value={url}
            label={p.copyLink}
            copiedLabel={p.linkCopied}
            failedLabel={p.linkCopyFailed}
          />
        )}
      </div>
    </section>
  );
}
