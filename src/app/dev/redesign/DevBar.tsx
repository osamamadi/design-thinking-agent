"use client";

import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { dev } from "./strings";

export type ViewState = "default" | "loading" | "empty" | "error";
export const VIEW_STATES: ViewState[] = ["default", "loading", "empty", "error"];

export interface DevChoice<K extends string> {
  label: string;
  value: K;
  options: { key: K; label: string }[];
  onChange: (key: K) => void;
}

/** One group of segmented buttons. */
function Choice<K extends string>({ label, value, options, onChange }: DevChoice<K>) {
  return (
    <fieldset className="flex flex-wrap items-center gap-1">
      <legend className="sr-only">{label}</legend>
      <span aria-hidden className="pe-1 text-xs text-faint">
        {label}
      </span>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={o.key === value}
          onClick={() => onChange(o.key)}
          className={cx(
            "min-h-9 rounded-sm px-2.5 text-xs font-medium",
            o.key === value ? "bg-ink text-paper" : "text-muted hover:bg-surface-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}

/**
 * Dev-only strip (NOT part of the design): switch the page state for screenshots.
 * Sits in normal flow at the top, below z-40 so sheets and scrims cover it.
 */
export function DevBar<A extends string, B extends string>(props: {
  state?: DevChoice<ViewState>;
  extra?: DevChoice<A>;
  extra2?: DevChoice<B>;
}) {
  return (
    <div
      role="region"
      aria-label={dev.barLabel}
      className="relative z-30 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-dashed border-line bg-surface-2/70 px-3 py-1"
    >
      <Link
        href="/dev/redesign"
        className="inline-flex min-h-9 items-center text-xs font-semibold text-primary-ink underline-offset-4 hover:underline"
      >
        {dev.back}
      </Link>
      {props.state && <Choice {...props.state} />}
      {props.extra && <Choice {...props.extra} />}
      {props.extra2 && <Choice {...props.extra2} />}
    </div>
  );
}

/** The usual Default / Loading / Empty / Error switch. */
export function stateChoice(
  value: ViewState,
  onChange: (s: ViewState) => void,
): DevChoice<ViewState> {
  return {
    label: dev.state,
    value,
    onChange,
    options: VIEW_STATES.map((k) => ({ key: k, label: dev.states[k] })),
  };
}
