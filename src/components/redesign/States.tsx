import { CloudOff, RotateCw } from "lucide-react";
import { he } from "@/i18n/he";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { BigButton } from "./BigButton";

/** Loading: a few soft bars where the content will be. One "loading" for screen readers. */
export function RdLoading({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <LoadingRegion label={he.common.loading} className={cx("flex flex-col gap-5", className)}>
      <Skeleton className="h-11 w-3/4 rounded-md" />
      <Skeleton className="h-5 w-full" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-lg" />
      ))}
    </LoadingRegion>
  );
}

/**
 * Empty: an empty note slot with a pin (a place waiting for the first note) + the way forward.
 * `compact` drops the big slot for tight places (the work panel).
 */
export function RdEmpty({
  title,
  body,
  action,
  compact = false,
  className,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col items-center gap-5 py-6 text-center", className)}>
      {!compact && (
        <span
          aria-hidden
          className="rd-tilt-a relative grid size-24 place-items-center rounded-[5px] border-[3px] border-dashed border-line"
        >
          <span className="rd-pin absolute -top-2 start-0 end-0 mx-auto size-4" />
        </span>
      )}
      <div className="flex max-w-md flex-col gap-2">
        <h2 className="text-2xl font-bold text-ink text-balance">{title}</h2>
        <p className="text-muted text-balance">{body}</p>
      </div>
      {action}
    </div>
  );
}

/** Error: what happened, what to do, one retry. No apology. */
export function RdError({
  title,
  body = he.common.loadErrorHint,
  onRetry,
  className,
}: {
  title: string;
  body?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cx("flex flex-col items-center gap-5 py-6 text-center", className)}
    >
      <span
        aria-hidden
        className="grid size-20 place-items-center rounded-full bg-danger-soft text-danger"
      >
        <CloudOff className="size-9" />
      </span>
      <div className="flex max-w-md flex-col gap-2">
        <h2 className="text-2xl font-bold text-ink text-balance">{title}</h2>
        <p className="text-muted text-balance">{body}</p>
      </div>
      {onRetry && (
        <BigButton variant="secondary" onClick={onRetry}>
          <RotateCw aria-hidden />
          {he.common.retry}
        </BigButton>
      )}
    </div>
  );
}
