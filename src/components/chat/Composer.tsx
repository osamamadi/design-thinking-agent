"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { SendHorizontal, Square } from "lucide-react";
import { he } from "@/i18n/he";
import { IconButton } from "@/components/ui/IconButton";
import { cx } from "@/components/ui/cx";

export interface ComposerProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  /** Disable entirely (e.g. while the conversation loads). */
  disabled?: boolean;
  autoFocus?: boolean;
}

const MAX_HEIGHT = 208; // ~8 lines, then it scrolls

/** Auto-growing textarea. Enter sends, Shift+Enter adds a line, IME composition is respected. */
export function Composer({ onSend, onStop, isStreaming, disabled, autoFocus }: ComposerProps) {
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const locked = disabled || isStreaming;
  const canSend = !locked && text.trim().length > 0;

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [text]);

  // Give focus back once the reply finishes, so the next thought can be typed right away.
  useEffect(() => {
    if (!locked && autoFocus) area.current?.focus();
  }, [locked, autoFocus]);

  const submit = () => {
    if (!canSend) return;
    onSend(text.trim());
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
        <div
          className={cx(
            "flex items-end gap-2 rounded-lg border border-line bg-surface p-1.5 ps-4 shadow-2 transition-shadow",
            "focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25",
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
            aria-describedby={hintId}
            placeholder={he.chat.composerPlaceholder}
            onChange={(e) => setText(e.target.value)}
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
        <p id={hintId} className="hidden px-1 text-xs text-faint sm:block">
          {he.chat.composerHint}
        </p>
      </form>
    </div>
  );
}
