// One low-fidelity drawing per component type. Nothing here is interactive: no buttons, inputs or
// links, so nothing reaches the tab order. Spec text is only ever a React text child (never HTML).

import { ChevronDown, Search } from "lucide-react";
import { wf } from "@/i18n/wireframe.he";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import type { NavBarComponent, RowChild, WireframeComponent } from "@/lib/wireframe/types";

/** Spec text: plain text, its own direction, long unbroken words wrap. */
export function T({ text, className }: { text: string; className?: string }) {
  return (
    <span dir={textDir(text)} className={cx("break-anywhere", className)}>
      {text}
    </span>
  );
}

/** A word only screen readers hear, so a sketch control reads as what it stands for. */
const Said = ({ text }: { text: string }) => <span className="sr-only">{`${text}: `}</span>;

const box = "rounded-xs border-2 border-line bg-surface";

function Leaf({ c }: { c: RowChild }) {
  switch (c.type) {
    case "header":
      return (
        <h3 className="text-lg font-semibold text-ink text-balance">
          <T text={c.text} />
        </h3>
      );
    case "text":
      return (
        <p className="text-sm text-muted">
          <T text={c.text} />
        </p>
      );
    case "input":
      if (c.inputType === "checkbox") {
        return (
          <p className="flex items-start gap-2 text-sm text-ink">
            <Said text={wf.inputTypes.checkbox} />
            <span aria-hidden className={cx(box, "mt-0.5 size-5 shrink-0 border-muted/70")} />
            <T text={c.label} className="min-w-0" />
          </p>
        );
      }
      return (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium text-muted">
            <Said text={wf.inputTypes[c.inputType]} />
            <T text={c.label} />
          </p>
          <div
            className={cx(
              box,
              "flex gap-2 px-2.5 py-2 text-sm text-faint",
              c.inputType === "multiline" ? "min-h-20 items-start" : "min-h-10 items-center",
            )}
          >
            {c.inputType === "search" && <Search aria-hidden className="size-4 shrink-0" />}
            <span className="min-w-0 grow">{c.placeholder && <T text={c.placeholder} />}</span>
            {c.inputType === "select" && <ChevronDown aria-hidden className="size-4 shrink-0" />}
          </div>
        </div>
      );
    case "button":
      return (
        <p
          className={cx(
            "flex min-h-10 items-center justify-center rounded-sm px-3 py-1.5 text-center text-sm font-medium",
            c.variant === "primary" ? "bg-muted text-surface" : "border-2 border-muted/70 text-ink",
          )}
        >
          <Said text={wf.buttonVariants[c.variant]} />
          <T text={c.label} className="min-w-0" />
        </p>
      );
    case "list":
      return (
        <div className="flex flex-col gap-1">
          {c.title && (
            <p className="text-sm font-semibold text-ink">
              <T text={c.title} />
            </p>
          )}
          <ul aria-label={c.title ? undefined : wf.list} className="flex flex-col">
            {c.items.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2 border-b border-dashed border-line py-1.5 text-sm text-ink last:border-b-0"
              >
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-muted" />
                <T text={item} className="min-w-0" />
              </li>
            ))}
          </ul>
        </div>
      );
    case "card":
      return (
        <section
          aria-label={wf.card}
          className="flex flex-col gap-1.5 rounded-sm border-2 border-line bg-surface p-3"
        >
          <p className="text-sm font-semibold text-ink">
            <T text={c.title} />
          </p>
          {c.text && (
            <p className="text-xs text-muted">
              <T text={c.text} />
            </p>
          )}
          {c.buttonLabel && (
            <p className="mt-1 self-start rounded-xs border-2 border-muted/70 px-2 py-0.5 text-xs font-medium text-ink">
              <Said text={wf.buttonVariants.secondary} />
              <T text={c.buttonLabel} />
            </p>
          )}
        </section>
      );
    case "image":
      return (
        <figure className="flex flex-col gap-1">
          <div
            role="img"
            aria-label={wf.imageBox}
            className="relative aspect-[16/9] w-full rounded-xs border-2 border-line bg-surface-2/60"
          >
            {/* The wireframe convention for "a picture goes here": a box with a cross. */}
            <svg
              aria-hidden
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full text-line"
            >
              <line
                x1="0"
                y1="0"
                x2="100"
                y2="100"
                stroke="currentColor"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="100"
                y1="0"
                x2="0"
                y2="100"
                stroke="currentColor"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
          <figcaption className="text-xs text-faint">
            <T text={c.caption} />
          </figcaption>
        </figure>
      );
  }
}

/** A top-level component or a row (children side by side, wrapping when narrow). */
export function SketchBlock({ c }: { c: Exclude<WireframeComponent, NavBarComponent> }) {
  if (c.type !== "row") return <Leaf c={c} />;
  return (
    <div className="flex flex-wrap items-start gap-3">
      {c.children.map((child) => (
        <div key={child.id} className="min-w-0 grow basis-32">
          <Leaf c={child} />
        </div>
      ))}
    </div>
  );
}

/** Tabs at the bottom of the frame: a dot per tab, the active one filled. */
export function SketchNav({ c }: { c: NavBarComponent }) {
  return (
    <nav aria-label={wf.navBar} className="border-t-2 border-line bg-surface px-1 pt-2 pb-3">
      <ul
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${c.items.length}, minmax(0, 1fr))` }}
      >
        {c.items.map((item, i) => {
          const active = i === c.activeIndex;
          return (
            <li key={i} className="flex min-w-0 flex-col items-center gap-1 text-center text-xs">
              <span
                aria-hidden
                className={cx(
                  "size-4 rounded-full border-2",
                  active ? "border-ink bg-ink" : "border-muted/60",
                )}
              />
              <T
                text={item}
                className={cx("max-w-full", active ? "font-semibold text-ink" : "text-muted")}
              />
              {active && <span className="sr-only">{wf.navCurrent}</span>}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
