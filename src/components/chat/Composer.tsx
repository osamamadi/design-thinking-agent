"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { SendHorizontal, Square } from "lucide-react";
import { he } from "@/i18n/he";
import type { SendMeta } from "@/lib/types";
import { MAX_MESSAGE_CHARS, messageLength } from "@/lib/chat/validate";
import { IconButton } from "@/components/ui/IconButton";
import { cx } from "@/components/ui/cx";

export interface ComposerProps {
  onSend: (text: string, meta: SendMeta) => void;
  onStop: () => void;
  /** This browser is receiving the reply: the send button becomes stop. */
  isStreaming: boolean;
  /** Locks the field (loading, or the companion is answering anyone in the team). */
  disabled?: boolean;
  /** One quiet line above the field, e.g. "the companion is answering Dana". */
  note?: string | null;
  autoFocus?: boolean;
}

const MAX_HEIGHT = 208; // ~8 lines, then it scrolls
const COUNTER_FROM = MAX_MESSAGE_CHARS - 400;
const num = new Intl.NumberFormat("he-IL");

/**
 * Auto-growing textarea. Enter sends, Shift+Enter adds a line, IME composition is respected.
 * Pasted characters are counted (research signal) and reported with the next send.
 */
export function Composer({
  onSend,
  onStop,
  isStreaming,
  disabled,
  note,
  autoFocus,
}: ComposerProps) {
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const pasted = useRef(0);
  const ownTurn = useRef(false);
  const focusedOnce = useRef(false);
  const hintId = useId();
  const locked = !!disabled || isStreaming;
  const length = messageLength(text.trim());
  const tooLong = length > MAX_MESSAGE_CHARS;
  const canSend = !locked && length > 0 && !tooLong;

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [text]);

  // Focus once the field first unlocks (chat loaded) and after THIS browser's reply, but not after
  // a teammate's reply: on phones that would pop the keyboard open while they read.
  useEffect(() => {
    if (isStreaming) ownTurn.current = true;
    if (locked || !autoFocus) return;
    if (!focusedOnce.current || ownTurn.current) area.current?.focus();
    focusedOnce.current = true;
    ownTurn.current = false;
  }, [isStreaming, locked, autoFocus]);

  const submit = () => {
    if (!canSend) return;
    const clean = text.trim();
    const pastedLength = Math.min(pasted.current, messageLength(clean));
    onSend(clean, { pasted: pastedLength > 0, pastedLength });
    pasted.current = 0;
    setText("");
  };

  return (
    <div className="shrink-0 border-t border-line bg-paper/90 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-6">
      <form
        className="mx-auto flex w-full max-w-measure flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p role="status" className={cx("px-1 text-sm text-muted", !note && "sr-only")}>
          {note && (
            <span className="flex items-start gap-2">
              <span
                aria-hidden
                className="mt-2 size-1.5 shrink-0 animate-blink rounded-full bg-primary"
              />
              <span>{note}</span>
            </span>
          )}
        </p>
        <div
          className={cx(
            "flex items-end gap-2 rounded-lg border border-line bg-surface p-1.5 ps-4 shadow-2 transition-shadow",
            "focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25",
            tooLong && "border-danger",
          )}
        >
          <label htmlFor={`${hintId}-input`} className="sr-only">
            {he.chat.composerLabel}
          </label>
          <textarea
            id={`${hintId}-input`}
            ref={area}
            rows={1}
            dir="auto"
            value={text}
            disabled={locked}
            aria-invalid={tooLong || undefined}
            aria-describedby={`${hintId} ${hintId}-count`}
            placeholder={he.chat.composerPlaceholder}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              pasted.current += messageLength(e.clipboardData.getData("text"));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            className="scrollbar-thin min-h-11 flex-1 resize-none bg-transparent py-2.5 text-start text-base text-ink outline-none placeholder:text-faint focus-visible:outline-none disabled:opacity-60"
          />
          {isStreaming ? (
            <IconButton aria-label={he.chat.stop} tone="danger" onClick={onStop}>
              <Square aria-hidden className="fill-current size-4!" />
            </IconButton>
          ) : (
            <IconButton aria-label={he.chat.send} tone="primary" type="submit" disabled={!canSend}>
              <SendHorizontal aria-hidden className="rtl:-scale-x-100" />
            </IconButton>
          )}
        </div>
        <div className="flex items-start justify-between gap-3 px-1 text-xs">
          <p id={hintId} className="hidden text-faint sm:block">
            {he.chat.composerHint}
          </p>
          <p
            id={`${hintId}-count`}
            aria-live="polite"
            className={cx(
              "ms-auto tabular-nums",
              tooLong ? "text-danger" : "text-faint",
              length < COUNTER_FROM && "sr-only",
            )}
          >
            {length >= COUNTER_FROM &&
              (tooLong
                ? he.chat.tooLong(num.format(MAX_MESSAGE_CHARS))
                : he.chat.charCount(num.format(length), num.format(MAX_MESSAGE_CHARS)))}
          </p>
        </div>
      </form>
    </div>
  );
}
