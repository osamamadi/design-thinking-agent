import { cx } from "./cx";

export interface EmptyStateProps {
  title: string;
  body?: string;
  /** Optional illustration (decorative). */
  art?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({ title, body, art, action, className, compact }: EmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col items-center text-center",
        compact ? "gap-2 py-6" : "gap-4 py-12",
        className,
      )}
    >
      {art && <div aria-hidden>{art}</div>}
      <div className="flex max-w-sm flex-col gap-1.5">
        <h2
          className={cx("font-semibold text-ink text-balance", compact ? "text-base" : "text-xl")}
        >
          {title}
        </h2>
        {body && <p className="text-sm text-muted text-balance">{body}</p>}
      </div>
      {action}
    </div>
  );
}
