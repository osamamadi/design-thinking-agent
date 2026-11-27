"use client";

import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";

export interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hints?: string[];
  error?: string | null;
  disabled?: boolean;
  /** Controlled show / hide (e.g. a generated password is shown). Uncontrolled when omitted. */
  visible?: boolean;
  onVisibleChange?: (v: boolean) => void;
}

/**
 * A room password: big LTR field, show / hide inside it at the inline end, hints and error under.
 * TODO(developer): Phase B keeps PasswordField's rules (passwordMessage, checkShort).
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    { id, label, value, onChange, hints = [], error, disabled, visible, onVisibleChange },
    ref,
  ) {
    const [own, setOwn] = useState(false);
    const shown = visible ?? own;
    const setShown = (v: boolean) => (onVisibleChange ? onVisibleChange(v) : setOwn(v));
    const describedBy = [...hints.map((_, i) => `${id}-h${i}`), `${id}-err`].join(" ");
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="text-base font-semibold text-ink">
          {label}
        </label>
        <div className="relative" dir="ltr">
          <input
            ref={ref}
            id={id}
            dir="ltr"
            type={shown ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            value={value}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => onChange(e.target.value)}
            className="rd-field pe-14 text-start"
          />
          {/* dir=ltr field: the toggle sits at its right edge in every language (inline end of the field). */}
          <button
            type="button"
            aria-pressed={shown}
            aria-controls={id}
            aria-label={shown ? he.password.hide : he.password.show}
            title={shown ? he.password.hide : he.password.show}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 end-1 my-auto grid size-12 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
          >
            {shown ? (
              <EyeOff aria-hidden className="size-5" />
            ) : (
              <Eye aria-hidden className="size-5" />
            )}
          </button>
        </div>
        {hints.map((h, i) => (
          <p key={i} id={`${id}-h${i}`} className="text-sm text-muted">
            {h}
          </p>
        ))}
        <p
          id={`${id}-err`}
          role="alert"
          className={cx("text-base text-danger", !error && "sr-only")}
        >
          {error}
        </p>
      </div>
    );
  },
);
