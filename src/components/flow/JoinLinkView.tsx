import Link from "next/link";
import { Link2Off, Loader2 } from "lucide-react";
import { he } from "@/i18n/he";
import { Logo } from "@/components/ui/Logo";
import { buttonClasses } from "@/components/ui/Button";

/**
 * /join/<code> before the flow takes over. "opening": a short wait while the code is saved.
 * "bad": the link holds no valid 6-digit code; the way out is typing the code by hand.
 */
export function JoinLinkView({ state }: { state: "opening" | "bad" }) {
  const l = he.join.link;
  return (
    <main className="flex min-h-dvh flex-col bg-paper">
      <header className="flex items-center gap-2.5 px-4 py-3 sm:px-6">
        <Logo />
        <span className="truncate text-sm font-semibold text-ink">
          <bdi>{he.app.name}</bdi>
        </span>
      </header>
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        {state === "opening" ? (
          <p role="status" className="flex items-center gap-3 text-lg font-medium text-muted">
            <Loader2 aria-hidden className="size-5 text-primary motion-safe:animate-spin" />
            {l.opening}
          </p>
        ) : (
          <section className="flex w-full max-w-md flex-col items-center gap-6 rounded-xl border border-line bg-surface p-6 text-center shadow-2 sm:p-8">
            {/* The spot where the code should be: an empty, dashed note with a cut link. */}
            <span
              aria-hidden
              className="grid size-20 place-items-center rounded-md border-[3px] border-dashed border-line text-faint motion-safe:rotate-[-3deg]"
            >
              <Link2Off className="size-8" />
            </span>
            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-bold text-ink text-balance">{l.badTitle}</h1>
              <p className="text-muted text-balance">{l.badBody}</p>
            </div>
            <Link
              href="/join"
              replace
              className={buttonClasses("primary", "lg", "w-full sm:w-auto")}
            >
              {l.manualEntry}
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
