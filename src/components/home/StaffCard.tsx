import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { he } from "@/i18n/he";
import { buttonClasses } from "@/components/ui/Button";

/** Home for lecturers and admins: one way in, to the workshop admin. */
export function StaffCard() {
  return (
    <article className="flex flex-col items-start gap-4 rounded-xl border border-line bg-surface p-6 shadow-2 sm:flex-row sm:items-center sm:gap-6">
      <span
        aria-hidden
        className="grid size-14 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-ink"
      >
        <ShieldCheck className="size-7" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="text-xl font-semibold text-ink">{he.home.staffTitle}</h2>
        <p className="max-w-prose text-muted">{he.home.staffBody}</p>
      </div>
      <Link href="/admin" className={buttonClasses("primary", "lg", "shrink-0")}>
        {he.home.staffCta}
        <ArrowLeft aria-hidden className="size-5 ltr:-scale-x-100" />
      </Link>
    </article>
  );
}
