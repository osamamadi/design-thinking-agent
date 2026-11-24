import { forwardRef } from "react";
import { cx } from "./cx";

export interface IconButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label"
> {
  /** Required: icon-only buttons need an accessible name. */
  "aria-label": string;
  tone?: "default" | "primary" | "danger";
  size?: "md" | "sm";
}

const tones = {
  default: "text-muted hover:text-ink hover:bg-surface-2",
  primary: "bg-primary text-on-primary hover:bg-primary-hover shadow-1",
  danger: "bg-ink text-paper hover:opacity-90",
};

/** 44px touch target by default; `sm` keeps a 44px hit area with a smaller visual. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { tone = "default", size = "md", className, type = "button", children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      title={rest["aria-label"]}
      className={cx(
        "inline-grid shrink-0 place-items-center rounded-md transition-colors duration-150",
        "disabled:pointer-events-none disabled:opacity-45 [&>svg]:size-5",
        size === "md" ? "size-11" : "size-11 [&>svg]:size-[18px]",
        tones[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
