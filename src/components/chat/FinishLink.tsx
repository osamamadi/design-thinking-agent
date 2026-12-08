import Link from "next/link";
import { Flag } from "lucide-react";
import { pt } from "@/i18n/prototype.he";

/**
 * Test only: the way out of the open Test cycle to the summary and questionnaire (/end).
 * Phones show the flag and a short word; from sm the full label.
 */
export function FinishLink() {
  return (
    <Link
      href="/end"
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-stage-test-ink transition-colors hover:bg-stage-test-soft"
    >
      <Flag aria-hidden className="size-4 rtl:-scale-x-100" />
      <span aria-hidden className="sm:hidden">
        {pt.finishShort}
      </span>
      <span className="sr-only sm:not-sr-only">{pt.finish}</span>
    </Link>
  );
}
