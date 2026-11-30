import { wf } from "@/i18n/wireframe.he";
import { cx } from "@/components/ui/cx";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { SketchBlock, SketchNav, T } from "./SketchBlocks";

export interface WireframeViewProps {
  spec: WireframeSpec;
  className?: string;
}

/**
 * A low-fidelity sketch of one screen: a phone outline on dotted sketch paper, greys and
 * outlines only, so it never reads as a finished design. Read-only and out of the tab order.
 * Components stack from the top; the nav bar (if any) is drawn at the bottom of the frame.
 */
export function WireframeView({ spec, className }: WireframeViewProps) {
  const nav = spec.components.find((c) => c.type === "nav_bar");
  const body = spec.components.filter((c) => c.type !== "nav_bar");

  return (
    <figure
      dir="rtl"
      aria-label={wf.sketchName(spec.title)}
      className={cx("flex w-full min-w-0 flex-col gap-2", className)}
    >
      <figcaption className="px-1 text-sm font-medium text-muted">
        <T text={spec.title} />
      </figcaption>
      <div
        className={cx(
          "flex min-h-[30rem] flex-col overflow-hidden rounded-xl border-2 border-muted/50 bg-surface",
          "shadow-1",
        )}
      >
        {/* Speaker slot: the one hint that this is a phone screen. */}
        <div aria-hidden className="flex justify-center pt-2.5 pb-1">
          <span className="h-1.5 w-14 rounded-full bg-line" />
        </div>
        <div
          className="flex grow flex-col gap-4 px-4 pt-3 pb-5"
          style={{
            backgroundImage: "radial-gradient(var(--c-line) 1px, transparent 1.2px)",
            backgroundSize: "16px 16px",
          }}
        >
          {body.map((c) => (
            <SketchBlock key={c.id} c={c} />
          ))}
        </div>
        {nav?.type === "nav_bar" && <SketchNav c={nav} />}
      </div>
    </figure>
  );
}
