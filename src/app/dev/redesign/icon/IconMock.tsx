"use client";

import { X } from "lucide-react";
import { BrandBar, Lede, Sheet, Title, Wall } from "@/components/redesign/Frame";
import { BubbleIcon } from "@/components/redesign/TabIcon";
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
function TabStrip({ mode }: { mode: Chrome }) {
  const c = chrome[mode];
  return (
    <div
      dir="ltr"
      className={cx("flex min-w-0 items-end gap-1 rounded-t-md px-2 pt-2", c.bar, c.text)}
    >
      <span
        className={cx(
          "flex h-9 w-56 min-w-0 shrink items-center gap-2 rounded-t-md px-3 text-[13px]",
          c.tab,
        )}
      >
        <BubbleIcon size={16} dark={mode === "dark"} />
        <span className="truncate">{t.tabTitle}</span>
        <X aria-hidden className="ms-auto size-3.5 shrink-0 opacity-70" />
      </span>
      <span className="flex h-9 w-40 min-w-0 shrink items-center gap-2 px-3 text-[13px] opacity-75">
        <span aria-hidden className="size-4 shrink-0 rounded-sm bg-current opacity-30" />
        <span className="truncate">{t.otherTab}</span>
      </span>
    </div>
  );
}

/** One browser theme: the tab strip, then the icon at 16 / 32 / 64 px on the tab colour. */
function Browser({ mode }: { mode: Chrome }) {
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="text-base font-semibold text-ink">
        {mode === "light" ? t.light : t.dark}
      </figcaption>
      <div className="min-w-0 overflow-hidden rounded-md border border-line">
        <TabStrip mode={mode} />
        <div dir="ltr" className={cx("flex items-end gap-5 px-4 py-4", chrome[mode].tab)}>
          {SIZES.map((s) => (
            <span key={s} className="flex flex-col items-center gap-1.5">
              <BubbleIcon size={s} dark={mode === "dark"} />
              <span className={cx("text-xs tabular-nums opacity-70", chrome[mode].text)}>
                {t.px(s)}
              </span>
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}

/** /dev/redesign/icon: the kept speech-bubble tab icon in a light and a dark browser, 16/32/64. */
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
            <div className="flex flex-col gap-8">
              <div className="flex flex-col gap-3">
                <Title>{t.title}</Title>
                <Lede>{dev.pages.icon.body}</Lede>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <Browser mode="light" />
                <Browser mode="dark" />
              </div>
            </div>
          </Sheet>
        </div>
      </main>
    </div>
  );
}
