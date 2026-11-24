import { cx } from "@/components/ui/cx";

// A workshop wall: sticky notes in the six stage colours, pinned around the edges,
// drifting very slowly. CSS animation only, so prefers-reduced-motion stills it.
const NOTES = [
  {
    c: "bg-stage-empathy",
    pos: "top-[8%] start-[6%]",
    size: "size-16 sm:size-24",
    rot: "-rotate-6",
    delay: "0s",
  },
  {
    c: "bg-stage-define",
    pos: "top-[22%] end-[8%]",
    size: "size-12 sm:size-20",
    rot: "rotate-3",
    delay: "-6s",
  },
  {
    c: "bg-stage-diverge",
    pos: "bottom-[14%] start-[12%]",
    size: "size-14 sm:size-28",
    rot: "rotate-6",
    delay: "-11s",
  },
  {
    c: "bg-stage-converge",
    pos: "bottom-[8%] end-[16%]",
    size: "size-10 sm:size-16",
    rot: "-rotate-3",
    delay: "-3s",
  },
  {
    c: "bg-stage-prototype",
    pos: "top-[52%] start-[-2%]",
    size: "size-10 sm:size-14",
    rot: "rotate-12",
    delay: "-15s",
  },
  {
    c: "bg-stage-test",
    pos: "top-[6%] end-[34%]",
    size: "size-8 sm:size-12",
    rot: "-rotate-12",
    delay: "-9s",
  },
];

export function AnimatedBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cx("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      {/* faint dot grid, like a whiteboard */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage: "radial-gradient(var(--c-line) 1.2px, transparent 1.2px)",
          backgroundSize: "22px 22px",
        }}
      />
      {NOTES.map((n, i) => (
        <span key={i} className={cx("absolute", n.pos)}>
          <span
            className={cx(
              "block animate-drift rounded-[4px] opacity-85 shadow-note",
              n.c,
              n.size,
              n.rot,
            )}
            style={{ animationDelay: n.delay }}
          />
        </span>
      ))}
    </div>
  );
}
