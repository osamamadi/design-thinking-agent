import { CircleAlert, RotateCcw } from "lucide-react";
import { he } from "@/i18n/he";
import { Button } from "./Button";
import { cx } from "./cx";

export interface ErrorStateProps {
  title: string;
  body?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
  className?: string;
}

export function ErrorState({
  title,
  body,
  onRetry,
  retryLabel = he.common.retry,
  compact,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cx(
        "flex flex-col items-center text-center",
        compact ? "gap-2 py-5" : "gap-4 py-12",
        className,
      )}
    >
      <span
        className="grid size-11 place-items-center rounded-full bg-danger-soft text-danger"
        aria-hidden
      >
        <CircleAlert className="size-5" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className={cx("font-semibold text-ink", compact ? "text-sm" : "text-lg")}>{title}</p>
        {body && <p className="text-sm text-muted">{body}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          <RotateCcw aria-hidden className="size-4" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
