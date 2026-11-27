"use client";

import { useId, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { he } from "@/i18n/he";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";

/**
 * A wide sheet of paper to write on, one send button. Big text, nothing else around it.
 * TODO(developer): Phase B keeps Composer's logic (Enter / Shift+Enter, length limit, stop, answering-for).
 */
export function Composer({ disabled }: { disabled?: boolean }) {
  const id = useId();
  const [text, setText] = useState("");
  return (
    <form
      className="mx-auto w-full max-w-[46rem]"
      onSubmit={(e) => {
        e.preventDefault();
        // TODO(developer): send(text)
      }}
    >
      <label htmlFor={id} className="sr-only">
        {he.chat.composerLabel}
      </label>
      <div
        className={cx(
          "flex items-end gap-2 rounded-lg border-2 border-line bg-surface p-2 shadow-2",
          "focus-within:border-primary",
        )}
      >
        <textarea
          id={id}
          dir={text ? textDir(text) : "rtl"}
          rows={2}
          value={text}
          disabled={disabled}
          placeholder={he.chat.composerPlaceholder}
          aria-describedby={`${id}-hint`}
          onChange={(e) => setText(e.target.value)}
          className="max-h-48 min-h-14 flex-1 resize-none bg-transparent px-3 py-2.5 text-start text-lg text-ink placeholder:text-faint focus:outline-none"
        />
        <button
          type="submit"
          aria-label={he.chat.send}
          title={he.chat.send}
          disabled={disabled}
          className="grid size-14 shrink-0 place-items-center rounded-md bg-primary text-on-primary shadow-1 hover:bg-primary-hover disabled:opacity-55"
        >
          {/* The arrow points toward the inline end (left in RTL). */}
          <SendHorizontal aria-hidden className="size-6 rtl:-scale-x-100" />
        </button>
      </div>
      <p id={`${id}-hint`} className="mt-1.5 hidden px-2 text-xs text-faint md:block">
        <bdi>{he.chat.composerHint}</bdi>
      </p>
    </form>
  );
}
