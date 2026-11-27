"use client";

import { X } from "lucide-react";
import { BrandBar, Lede, Sheet, Title, Wall } from "@/components/redesign/Frame";
import { CurrentIcon, TabIcon } from "@/components/redesign/TabIcon";
import { cx } from "@/components/ui/cx";
import { DevBar } from "../DevBar";
import { dev } from "../strings";

const t = dev.icon;
const SIZES = [16, 32, 64];

type Chrome = "light" | "dark";
const chrome: Record<Chrome, { bar: string; tab: string; text: string }> = {
  light: {
    bar: "bg-[var(--rd-chrome-light-bar)]",
    tab: "bg-[var(--rd-chrome-light-tab)]",
    text: "text-[var(--rd-chrome-light-text)]",
  },
  dark: {
    bar: "bg-[var(--rd-chrome-dark-bar)]",
    tab: "bg-[var(--rd-chrome-dark-tab)]",
    text: "text-[var(--rd-chrome-dark-text)]",
  },
};

/** A fake tab strip (always LTR, like the browser): our tab with the icon, and a neighbour tab. */
function TabStrip({ mode, proposed }: { mode: Chrome; proposed: boolean }) {
  const c = chrome[mode];
  return (
    <div dir="ltr" className={cx("flex items-end gap-1 rounded-t-md px-2 pt-2", c.bar, c.text)}>
      <span className={cx("flex h-9 w-56 items-center gap-2 rounded-t-md px-3 text-[13px]", c.tab)}>
        {proposed ? <TabIcon size={16} /> : <CurrentIcon size={16} dark={mode === "dark"} />}
        <span className="truncate">{t.tabTitle}</span>
        <X aria-hidden className="ms-auto size-3.5 opacity-70" />
      </span>
      <span className="flex h-9 w-40 items-center gap-2 px-3 text-[13px] opacity-75">
        <span aria-hidden className="size-4 rounded-sm bg-current opacity-30" />
        <span className="truncate">{t.otherTab}</span>
      </span>
    </div>
  );
}

function Row({ label, proposed }: { label: string; proposed: boolean }) {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-lg font-semibold text-ink">{label}</figcaption>
      <div className="grid gap-4 sm:grid-cols-2">
        {(["light", "dark"] as const).map((m) => (
          <div key={m} className="flex flex-col gap-2">
            <span className="text-sm text-muted">{m === "light" ? t.light : t.dark}</span>
            <div className="overflow-hidden rounded-md border border-line">
              <TabStrip mode={m} proposed={proposed} />
              <div
                dir="ltr"
                className={cx("flex items-end gap-5 px-4 py-4", chrome[m].tab)}
                aria-label={t.sizes}
              >
                {SIZES.map((s) =>
                  proposed ? (
                    <TabIcon key={s} size={s} />
                  ) : (
                    <CurrentIcon key={s} size={s} dark={m === "dark"} />
                  ),
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}

/** /dev/redesign/icon: today's tab icon next to the proposed one, light and dark, 16/32/64. */
export function IconMock() {
  return (
    <div className="flex min-h-dvh flex-col">
      <DevBar />
      <main className="relative flex-1 overflow-hidden">
        <Wall />
        <BrandBar />
        <div className="relative px-4 pb-16 pt-4 sm:pt-8">
          <Sheet width="wide">
            {/* A static picture: no loading / empty / error states on this page. */}
            <div className="flex flex-col gap-10">
              <div className="flex flex-col gap-3">
                <Title>{t.title}</Title>
                <Lede>{dev.pages.icon.body}</Lede>
              </div>
              <Row label={t.proposed} proposed />
              <Row label={t.current} proposed={false} />
            </div>
          </Sheet>
        </div>
      </main>
    </div>
  );
}
