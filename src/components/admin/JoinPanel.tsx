"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Maximize2, Minimize2 } from "lucide-react";
import { he } from "@/i18n/he";
import type { WorkshopStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { cx } from "@/components/ui/cx";

export interface JoinPanelProps {
  joinCode: string;
  status: WorkshopStatus;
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
 * What the lecturer projects: a big QR of <origin>/join/<code>, the 6-digit code under it, and
 * the link as text. The QR is always black on white with a 4-module quiet zone (dark mode too),
 * error level M. "Full screen" fills the projector with just this panel.
 */
export function JoinPanel({ joinCode, status, className }: JoinPanelProps) {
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
        "flex flex-col items-center gap-6 rounded-xl border border-line bg-surface px-4 py-8 text-center shadow-1 sm:px-8",
        "[&:fullscreen]:justify-center [&:fullscreen]:overflow-auto [&:fullscreen]:rounded-none [&:fullscreen]:border-0",
        className,
      )}
    >
      <div className="flex w-full flex-wrap items-start justify-between gap-3 text-start">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={`${id}-title`} className="text-xl font-semibold text-ink">
            {p.title}
          </h2>
          <p className="max-w-prose text-sm text-muted">{p.body}</p>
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
        <p role="status" className="w-full rounded-md bg-surface-2 px-3 py-2 text-sm text-ink">
          {p.closedNote}
        </p>
      )}

      <div
        className={cx(
          "flex w-full flex-col items-center gap-6",
          !fullscreen && "lg:flex-row lg:items-center lg:justify-center lg:gap-14",
        )}
      >
        {/* Literal white + black on purpose: scanners need the contrast in every theme. */}
        <div
          className={cx(
            "w-full shrink-0 rounded-lg bg-white p-2 shadow-2",
            fullscreen ? "max-w-[min(62vh,90vw)]" : "max-w-md lg:max-w-sm",
            closed && "opacity-40",
          )}
        >
          {url ? (
            <QRCodeSVG
              value={url}
              level="M"
              marginSize={4}
              size={512}
              bgColor="#ffffff"
              fgColor="#000000"
              title={p.qrTitle(url)}
              className="block h-auto w-full"
            />
          ) : (
            <span role="status" className="grid aspect-square w-full place-items-center">
              <span className="sr-only">{p.preparing}</span>
              <span aria-hidden className="size-3/4 animate-pulse rounded-md bg-black/10" />
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-3">
            <p
              dir="ltr"
              aria-label={`${he.admin.joinCode}: ${joinCode.split("").join(" ")}`}
              className={cx(
                "select-all font-bold leading-none tabular-nums text-ink",
                "tracking-[0.18em] [padding-inline-start:0.18em]",
                fullscreen ? "text-[min(12vw,9rem)]" : "text-5xl sm:text-7xl",
              )}
            >
              {joinCode}
            </p>
            <CopyButton
              value={joinCode}
              label={he.admin.copyCode}
              copiedLabel={he.admin.copied}
              failedLabel={he.admin.copyFailed}
            />
          </div>

          <div className="flex w-full max-w-xl flex-col items-center gap-2 border-t border-line pt-5">
            <span className="text-xs text-faint">{p.link}</span>
            {url ? (
              <p
                dir="ltr"
                className={cx(
                  "select-all font-medium text-ink break-anywhere",
                  fullscreen ? "text-2xl" : "text-base sm:text-lg",
                )}
              >
                {url}
              </p>
            ) : (
              <span
                aria-hidden
                className="block h-5 w-64 max-w-full animate-pulse rounded-sm bg-surface-2"
              />
            )}
            {url && (
              <CopyButton
                value={url}
                label={p.copyLink}
                copiedLabel={p.linkCopied}
                failedLabel={p.linkCopyFailed}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
