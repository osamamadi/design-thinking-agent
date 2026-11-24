import Link from "next/link";
import { Plus } from "lucide-react";
import { he } from "@/i18n/he";

/** A post-it on the wall: the one playful, tilted object on the home screen. Whole note is the link. */
export function StartNewCard() {
  return (
    <Link
      href="/chat"
      className="group relative flex min-h-48 flex-col justify-between gap-6 rounded-md bg-note p-6 text-on-note shadow-note transition-transform duration-200 motion-safe:rotate-[1.5deg] motion-safe:hover:rotate-0 focus-visible:rotate-0"
    >
      <span
        aria-hidden
        className="absolute -top-2.5 start-1/2 h-5 w-16 -translate-x-1/2 rotate-[-3deg] rounded-[2px] bg-surface/70 rtl:translate-x-1/2"
      />
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">{he.home.startNewTitle}</h2>
        <p className="text-on-note/85">{he.home.startNewBody}</p>
      </div>
      <span className="inline-flex items-center gap-2 self-start rounded-md bg-on-note px-4 py-2.5 text-sm font-semibold text-note">
        <Plus aria-hidden className="size-4" />
        {he.home.startNewCta}
      </span>
    </Link>
  );
}
