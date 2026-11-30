"use client";

import { useId, type ChangeEvent, type KeyboardEvent } from "react";
import { wf } from "@/i18n/wireframe.he";
import { specDir } from "./dir";
import { cx } from "@/components/ui/cx";
import { cleanText, codePointLength, flattenLines } from "@/lib/wireframe/clean";
import type { OpErrorCode } from "@/lib/wireframe/ops";

export interface EditorFieldProps {
  label: string;
  value: string;
  max: number;
  optional?: boolean;
  error?: OpErrorCode;
  onChange: (value: string) => void;
}

function message(code: OpErrorCode, max: number) {
  if (code === "empty" || code === "required") return wf.fieldErrors.empty;
  if (code === "too_long") return wf.fieldErrors.tooLong(max);
  return wf.fieldErrors.other;
}

/**
 * Spec texts are one line (the validator turns line breaks into spaces). Show that while typing:
 * a pasted line break becomes a space in the field itself, one for one so the caret stays put.
 */
function changeHandler(onChange: (value: string) => void) {
  return (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const el = e.target;
    const flat = flattenLines(el.value);
    if (flat !== el.value) {
      const { selectionStart, selectionEnd } = el;
      el.value = flat;
      el.setSelectionRange(selectionStart, selectionEnd);
    }
    onChange(flat);
  };
}

/** Enter would add a line break that is never saved, so it does nothing in the textarea. */
function blockEnter(e: KeyboardEvent<HTMLTextAreaElement>) {
  if (e.key === "Enter" && !e.nativeEvent.isComposing) e.preventDefault();
}

/** One text of the spec: label, counter, inline error. Long texts get a (wrapping) textarea. */
export function EditorField({ label, value, max, optional, error, onChange }: EditorFieldProps) {
  const id = useId();
  // Counts what will be saved: the cleaned text, as the validator measures it.
  const used = codePointLength(cleanText(value));
  const multiline = max > 80;
  const handleChange = changeHandler(onChange);
  const field = cx(
    "w-full min-w-0 rounded-sm border bg-surface px-3 text-base text-ink break-anywhere",
    "placeholder:text-faint focus-visible:outline-offset-0",
    error ? "border-danger" : "border-line",
  );

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <label htmlFor={id} className="font-medium text-ink">
          {label}
          {optional && <span className="ms-1.5 text-xs font-normal text-faint">{wf.optional}</span>}
        </label>
        <span
          className={cx("shrink-0 text-xs tabular-nums", used > max ? "text-danger" : "text-faint")}
        >
          <span aria-hidden>
            <bdi dir="ltr">{`${used}/${max}`}</bdi>
          </span>
          <span id={`${id}-count`} className="sr-only">
            {wf.counter(used, max)}
          </span>
        </span>
      </div>
      {multiline ? (
        <textarea
          id={id}
          value={value}
          rows={3}
          dir={specDir(value)}
          onChange={handleChange}
          onKeyDown={blockEnter}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-count${error ? ` ${id}-err` : ""}`}
          className={cx(field, "min-h-24 resize-y py-2")}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          dir={specDir(value)}
          autoComplete="off"
          onChange={handleChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-count${error ? ` ${id}-err` : ""}`}
          className={cx(field, "min-h-11")}
        />
      )}
      {error && (
        <p id={`${id}-err`} className="text-sm text-danger">
          {message(error, max)}
        </p>
      )}
    </div>
  );
}
