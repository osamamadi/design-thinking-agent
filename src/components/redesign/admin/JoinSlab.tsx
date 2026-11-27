import { Copy, Maximize2 } from "lucide-react";
import { he } from "@/i18n/he";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { BigButton } from "../BigButton";

/**
 * What the lecturer projects: the workshop's name, the 6-digit code huge on a dark slab with a
 * strip of tape (a sign taped to the board), and the link. Each appears once on the screen.
 * TODO(developer): Phase B keeps JoinPanel's fullscreen + copy + origin logic.
 */
export function JoinSlab({
  workshopName,
  joinCode,
  url,
  closed = false,
}: {
  workshopName: string;
  joinCode: string;
  url: string;
  closed?: boolean;
}) {
  const p = he.admin.joinPanel;
  return (
    <div className="flex flex-col gap-8 p-6 sm:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-2xl font-bold text-ink">{p.title}</h2>
          <p
            dir={textDir(workshopName)}
            className="text-xl font-semibold text-muted break-anywhere"
          >
            {workshopName}
          </p>
        </div>
        <BigButton variant="secondary">
          <Maximize2 aria-hidden />
          {p.fullscreen}
        </BigButton>
      </div>

      {closed && <p className="rounded-md bg-danger-soft px-4 py-3 text-ink">{p.closedNote}</p>}

      <div
        className={cx(
          "rd-tape relative flex flex-col items-center gap-3 rounded-lg px-4 py-10 sm:py-14",
          "bg-[var(--rd-slab)] text-[var(--rd-on-slab)]",
          closed && "opacity-45",
        )}
      >
        <span className="text-base opacity-80 sm:text-lg">{he.admin.joinCode}</span>
        <span className="sr-only">{p.codeSr(joinCode.split("").join(" "))}</span>
        <p
          aria-hidden
          dir="ltr"
          className="flex select-all gap-[0.35em] font-bold leading-none tabular-nums tracking-[0.06em] text-[clamp(3.5rem,16vw,9.5rem)]"
        >
          <span>{joinCode.slice(0, 3)}</span>
          <span>{joinCode.slice(3)}</span>
        </p>
      </div>

      <div className="flex flex-col items-center gap-3 text-center">
        <span className="text-sm text-muted">{p.link}</span>
        <p dir="ltr" className="select-all text-lg font-medium text-ink break-anywhere sm:text-2xl">
          {url}
        </p>
        <BigButton variant="ghost">
          <Copy aria-hidden />
          {p.copyLink}
        </BigButton>
      </div>
    </div>
  );
}
