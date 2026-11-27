import Link from "next/link";
import { ArrowRight, Download, RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import { longDate } from "@/components/shell/dates";
import { textDir } from "@/components/ui/bidi";
import { BigButton } from "../BigButton";

/** Back to all workshops: points toward the inline start (right in RTL). */
export function BackLink() {
  return (
    // Mock: back to the mock index. TODO(developer): href="/admin".
    <Link
      href="/dev/redesign"
      className="-ms-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-base font-medium text-muted hover:text-ink"
    >
      <ArrowRight aria-hidden className="size-5 ltr:-scale-x-100" />
      {he.admin.allWorkshops}
    </Link>
  );
}

/** The workshop's name as the page title (very large), its status, when it opened, refresh. */
export function WorkshopHead({
  name,
  open,
  createdAt,
  updated,
}: {
  name: string;
  open: boolean;
  createdAt: number;
  updated: string;
}) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1
          dir={textDir(name)}
          className="min-w-0 text-3xl font-bold leading-[1.15] tracking-tight text-ink text-balance break-anywhere sm:text-4xl"
        >
          {name}
        </h1>
        <span
          className={
            open
              ? "inline-flex min-h-8 items-center gap-2 rounded-sm bg-stage-converge-soft px-3 text-sm font-semibold text-stage-converge-ink"
              : "inline-flex min-h-8 items-center gap-2 rounded-sm bg-surface-2 px-3 text-sm font-semibold text-muted"
          }
        >
          <span
            aria-hidden
            className={
              open ? "size-2 rounded-full bg-stage-converge" : "size-2 rounded-full bg-faint"
            }
          />
          {open ? he.admin.status.open : he.admin.status.closed}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted">
        <span>{he.admin.createdOn(longDate(createdAt))}</span>
        <span role="status">{updated}</span>
        <button
          type="button"
          className="-ms-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2 font-medium text-muted hover:bg-surface-2 hover:text-ink"
        >
          <RefreshCw aria-hidden className="size-4" />
          {he.admin.refresh}
        </button>
      </div>
    </header>
  );
}

/** Research export: one note, three big download buttons. */
export function ExportList() {
  const files = he.admin.exportFiles;
  return (
    <div className="flex flex-col gap-6 p-6 sm:p-10">
      <div className="flex max-w-2xl flex-col gap-2">
        <h2 className="text-2xl font-bold text-ink">{he.admin.exportTitle}</h2>
        <p className="text-muted">{he.admin.exportNote}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {(Object.keys(files) as (keyof typeof files)[]).map((k) => (
          // TODO(developer): ExportPanel's download + error handling.
          <BigButton key={k} variant="secondary">
            <Download aria-hidden />
            {he.admin.exportButton(files[k], `${k}.csv`)}
          </BigButton>
        ))}
      </div>
    </div>
  );
}
