import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cx } from "@/components/ui/cx";

export type BigButtonVariant = "primary" | "secondary" | "ghost" | "dashed";

const base =
  "inline-flex min-h-14 select-none items-center justify-center gap-2.5 rounded-md px-7 text-lg font-semibold " +
  "transition-[background-color,color,box-shadow,border-color] duration-150 active:translate-y-px " +
  "disabled:pointer-events-none disabled:opacity-55 [&>svg]:size-5 [&>svg]:shrink-0";

const variants: Record<BigButtonVariant, string> = {
  primary: "bg-primary text-on-primary shadow-2 hover:bg-primary-hover",
  secondary: "border border-line bg-surface text-ink shadow-1 hover:bg-surface-2",
  ghost: "text-ink hover:bg-surface-2",
  // An empty note slot: "add one here".
  dashed:
    "border-2 border-dashed border-line text-primary-ink hover:border-primary hover:bg-primary-soft/40",
};

export function bigButtonClasses(variant: BigButtonVariant = "primary", extra?: string) {
  return cx(base, variants[variant], extra);
}

export interface BigButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BigButtonVariant;
  loading?: boolean;
  loadingLabel?: string;
}

/** The one obvious action of a screen: 56px tall, large text. */
export const BigButton = forwardRef<HTMLButtonElement, BigButtonProps>(function BigButton(
  {
    variant = "primary",
    loading,
    loadingLabel,
    className,
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={bigButtonClasses(variant, className)}
      {...rest}
    >
      {loading ? (
        <>
          <Loader2 aria-hidden className="motion-safe:animate-spin" />
          <span>{loadingLabel ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
});
