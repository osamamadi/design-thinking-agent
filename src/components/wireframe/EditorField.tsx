"use client";

import { useId } from "react";
import { wf } from "@/i18n/wireframe.he";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { codePointLength } from "@/lib/wireframe/clean";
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

/** One text of the spec: label, counter, inline error. Long texts get a textarea. */
export function EditorField({ label, value, max, optional, error, onChange }: EditorFieldProps) {
  const id = useId();
  const used = codePointLength(value.trim());
  const multiline = max > 80;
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
          dir={textDir(value)}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-count${error ? ` ${id}-err` : ""}`}
          className={cx(field, "min-h-24 resize-y py-2")}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          dir={textDir(value)}
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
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
