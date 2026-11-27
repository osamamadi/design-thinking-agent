import { cx } from "@/components/ui/cx";

/*
 * Four small, faint post-its pinned in the empty margins of the wall (lg and up only, where the
 * margins beside the sheet are wide enough that a note never sits under text). Each has a folded
 * corner and a soft shadow, drifts a few pixels, and stays inside the viewport. The drift is a CSS
 * animation that is switched off under prefers-reduced-motion (see .rd-wallnote in redesign.css).
 */
const NOTES = [
  {
    c: "var(--c-empathy)",
    pos: "top-[30%] start-[3%]",
    size: "size-16",
    rot: "-6deg",
    delay: "0s",
  },
  {
    c: "var(--c-converge)",
    pos: "top-[64%] start-[6%]",
    size: "size-12",
    rot: "5deg",
    delay: "-7s",
  },
  { c: "var(--c-define)", pos: "top-[24%] end-[4%]", size: "size-14", rot: "4deg", delay: "-3s" },
  {
    c: "var(--c-prototype)",
    pos: "top-[70%] end-[3%]",
    size: "size-12",
    rot: "-4deg",
    delay: "-11s",
  },
] as const;

export function WallNotes({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-testid="wall-notes"
      className={cx("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="rd-dots absolute inset-0 opacity-60" />
      {NOTES.map((n) => (
        <span
          key={n.c}
          className={cx("rd-wallnote absolute hidden! lg:block!", n.pos, n.size)}
          style={
            {
              "--rd-wn-c": n.c,
              "--rd-wn-rot": n.rot,
              animationDelay: n.delay,
            } as React.CSSProperties
          }
        >
          <span className="rd-wallnote-paper" />
        </span>
      ))}
    </div>
  );
}
