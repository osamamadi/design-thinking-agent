import type { Metadata } from "next";
import { he } from "@/i18n/he";
import { Logo } from "@/components/ui/Logo";
import { NotFoundView } from "@/components/ui/NotFoundView";

export const metadata: Metadata = { title: `${he.notFound.title} | ${he.app.name}` };

/** Unmatched URLs and notFound() calls. Renders inside the root layout (theme + RTL apply). */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-paper">
      <header className="flex items-center gap-2.5 px-4 py-3 sm:px-6">
        <Logo />
        <span className="text-sm font-semibold text-ink">
          <bdi>{he.app.name}</bdi>
        </span>
      </header>
      <NotFoundView />
    </main>
  );
}
