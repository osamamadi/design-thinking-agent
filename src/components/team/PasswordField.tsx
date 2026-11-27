"use client";

import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { he } from "@/i18n/he";
import { passwordProblem } from "@/components/flow/routes";
import { cx } from "@/components/ui/cx";

export interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Server answer, already in Hebrew. Shown under the field like the inline check. */
  error?: string | null;
  /** Show "too short" too (after the first submit). "Too long" always shows while typing. */
  checkShort?: boolean;
  /** Lines under the field: the rule, and the "share it, not a personal one" hint when choosing. */
  hints?: string[];
  /** Start visible (an admin's generated password). The toggle still works. */
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Extra ids read with the field (a lockout line). */
  describedBy?: string;
  /** Visual size: lg in the student flow, md inside panels. */
  size?: "md" | "lg";
}

/** The inline check for a room-password field, in Hebrew (null = fine to send). */
export function passwordMessage(value: string, checkShort: boolean): string | null {
  const problem = passwordProblem(value);
  if (problem === "too_long") return he.password.too_long;
  if (problem === "too_short" && checkShort) return he.password.too_short;
  return null;
}

/**
 * One room-password input with a show / hide toggle at the inline end. No browser autofill or
 * password-manager save (`autoComplete="off"`): it is a shared team secret, not the student's.
 */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField(props, ref) {
    const {
      id,
      label,
      value,
      onChange,
      error,
      checkShort = false,
      hints = [],
      size = "lg",
    } = props;
    const [ownVisible, setOwnVisible] = useState(false);
    const visible = props.visible ?? ownVisible;
    const setVisible = (v: boolean) => {
      setOwnVisible(v);
      props.onVisibleChange?.(v);
    };
    const message = passwordMessage(value, checkShort) ?? error ?? null;
    const hintIds = hints.map((_, i) => `${id}-hint${i}`);
    const Icon = visible ? EyeOff : Eye;

    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={id}
            type={visible ? "text" : "password"}
            // No dir="auto": a Latin password would flip the box to LTR and run under the eye
            // button, which sits at the RTL inline end. Bidi still orders each run correctly.
            value={value}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            // Password managers: this is not a login field.
            data-1p-ignore
            data-lpignore="true"
            autoFocus={props.autoFocus}
            disabled={props.disabled}
            aria-invalid={!!message || undefined}
            aria-describedby={[`${id}-msg`, ...hintIds, props.describedBy]
              .filter(Boolean)
              .join(" ")}
            onChange={(e) => onChange(e.target.value)}
            className={cx(
              "w-full rounded-md border-2 bg-paper pe-13 ps-4 text-start text-ink",
              "placeholder:text-faint focus:border-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20",
              "disabled:opacity-60",
              size === "lg" ? "min-h-12 text-base" : "min-h-11 text-base",
              visible && "font-medium",
              message ? "border-danger focus:border-danger" : "border-line",
            )}
          />
          <button
            type="button"
            aria-pressed={visible}
            aria-label={visible ? he.password.hide : he.password.show}
            aria-controls={id}
            disabled={props.disabled}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 end-0 grid w-12 place-items-center rounded-e-md text-muted hover:text-ink focus-visible:z-10 disabled:opacity-55"
          >
            <Icon aria-hidden className="size-5" />
          </button>
        </div>
        <p
          id={`${id}-msg`}
          role="alert"
          className={cx("text-sm text-danger", !message && "sr-only")}
        >
          {message}
        </p>
        {hints.map((h, i) => (
          <p key={h} id={hintIds[i]} className="text-sm text-faint">
            {h}
          </p>
        ))}
      </div>
    );
  },
);
