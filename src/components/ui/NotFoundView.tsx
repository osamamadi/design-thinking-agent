import Link from "next/link";
import { he } from "@/i18n/he";
import { buttonClasses } from "./Button";
import { cx } from "./cx";

/**
 * 404 in the workshop-wall language: the spot where a sticky note should be, left empty.
 * Used by app/not-found.tsx and by pages that hide themselves from the wrong role (admin).
 */
export function NotFoundView({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        "flex flex-1 flex-col items-center justify-center gap-8 px-4 py-16 text-center",
        className,
      )}
    >
      <div aria-hidden className="relative">
        <span className="absolute -top-2 start-1/2 z-10 size-4 rounded-full bg-stage-empathy shadow-note ltr:-translate-x-1/2 rtl:translate-x-1/2" />
        <span className="grid size-40 place-items-center rounded-md border-[3px] border-dashed border-line bg-surface/60 motion-safe:rotate-[3deg] sm:size-48">
          <span dir="ltr" className="text-5xl font-bold tracking-tight text-faint sm:text-6xl">
            {he.notFound.code}
          </span>
        </span>
      </div>
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-3xl font-bold text-ink text-balance">{he.notFound.title}</h1>
        <p className="text-muted text-balance">{he.notFound.body}</p>
      </div>
      <Link href="/" className={buttonClasses("primary", "lg")}>
        {he.notFound.cta}
      </Link>
    </div>
  );
}
