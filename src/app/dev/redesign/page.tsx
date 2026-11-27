import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandBar, Lede, Sheet, Title, Wall } from "@/components/redesign/Frame";
import { cx } from "@/components/ui/cx";
import { dev } from "./strings";

const PAGES = ["join", "rooms", "chat", "admin", "icon"] as const;
// One stage colour per screen, as the tab of a note (decoration only).
const TABS = [
  "bg-stage-empathy",
  "bg-stage-define",
  "bg-stage-diverge",
  "bg-stage-converge",
  "bg-stage-prototype",
];

// Dev-only index of the redesign mocks (docs/redesign-contract.md).
export default function RedesignIndex() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="relative min-h-dvh overflow-hidden">
      <Wall notes />
      <BrandBar />
      <div className="relative px-4 pb-16 pt-4 sm:pt-10">
        <Sheet width="medium">
          <div className="flex flex-col gap-3">
            <Title>{dev.indexTitle}</Title>
            <Lede>{dev.indexBody}</Lede>
          </div>
          <ul className="mt-8 flex flex-col divide-y divide-line border-y border-line">
            {PAGES.map((p, i) => (
              <li key={p}>
                <Link
                  href={`/dev/redesign/${p}`}
                  className="group flex min-h-20 items-center gap-4 py-4 hover:bg-paper/70"
                >
                  <span aria-hidden className={cx("h-10 w-2.5 shrink-0 rounded-full", TABS[i])} />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-xl font-semibold text-ink group-hover:underline group-hover:underline-offset-4">
                      {dev.pages[p].title}
                    </span>
                    <span className="text-muted">{dev.pages[p].body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Sheet>
      </div>
    </main>
  );
}
