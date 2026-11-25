"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cx } from "./cx";

export interface CopyButtonProps {
  value: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
  /** "note": dark ink chip that sits on a post-it. "plain": secondary button. */
  tone?: "note" | "plain";
  className?: string;
}

type State = "idle" | "copied" | "failed";

/** Copies `value`; the label turns into a confirmation for 2.5 s (announced politely). */
export function CopyButton({
  value,
  label,
  copiedLabel,
  failedLabel,
  tone = "plain",
  className,
}: CopyButtonProps) {
  const [state, setState] = useState<State>("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2500);
  };

  return (
    <span className={cx("inline-flex flex-col gap-1", className)}>
      <button
        type="button"
        onClick={() => void copy()}
        className={cx(
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors",
          tone === "note"
            ? "bg-on-note text-note hover:opacity-90"
            : "border border-line bg-surface text-ink shadow-1 hover:bg-surface-2",
        )}
      >
        {state === "copied" ? (
          <Check aria-hidden className="size-4" />
        ) : (
          <Copy aria-hidden className="size-4" />
        )}
        {state === "copied" ? copiedLabel : label}
      </button>
      <span aria-live="polite" className={cx(state === "failed" ? "text-xs" : "sr-only")}>
        {state === "failed" ? failedLabel : state === "copied" ? copiedLabel : ""}
      </span>
    </span>
  );
}
