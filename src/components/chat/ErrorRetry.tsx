import { CircleAlert, RotateCcw } from "lucide-react";
import { he } from "@/i18n/he";
import type { ChatErrorCode } from "@/lib/types";
import { Button } from "@/components/ui/Button";

export interface ErrorRetryProps {
  code: ChatErrorCode;
  /** Omitted when resending cannot help (e.g. the daily limit). */
  onRetry?: () => void;
  retrying?: boolean;
}

/** Inline, under the failed student message. Says what happened and what to do next. */
export function ErrorRetry({ code, onRetry, retrying }: ErrorRetryProps) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
      <span className="flex items-center gap-1.5 text-danger">
        <CircleAlert aria-hidden className="size-4 shrink-0" />
        {he.errors[code]}
      </span>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} loading={retrying} className="min-h-11">
          <RotateCcw aria-hidden className="size-4" />
          {he.chat.retry}
        </Button>
      )}
    </div>
  );
}
