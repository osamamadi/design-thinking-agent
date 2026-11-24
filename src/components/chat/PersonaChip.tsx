"use client";

import { useId, useState } from "react";
import { UserRoundCheck, X } from "lucide-react";
import { he } from "@/i18n/he";
import type { PersonaArtifact } from "@/lib/types";
import { IconButton } from "@/components/ui/IconButton";
import { Popover } from "@/components/ui/Popover";
import { textDir } from "@/components/ui/bidi";
import { relativeDay } from "@/components/shell/dates";

export interface PersonaChipProps {
  /** Renders nothing when no persona was saved yet. */
  persona: PersonaArtifact | undefined;
}

/** Read-only proof that the persona was saved: a small chip that opens the saved text. */
export function PersonaChip({ persona }: PersonaChipProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  if (!persona) return null;
  const text = persona.content.trim();

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      labelledBy={titleId}
      align="end"
      anchor="container"
      padded={false}
      className="flex flex-col gap-2"
      trigger={(p) => (
        <button
          type="button"
          {...p}
          className="group inline-flex min-h-11 shrink-0 items-center rounded-md px-1"
        >
          <span className="inline-flex items-center gap-1.5 rounded-xs border border-stage-empathy-ink/25 bg-stage-empathy-soft px-2 py-1 text-xs font-medium text-stage-empathy-ink transition-shadow group-hover:shadow-1 group-aria-expanded:shadow-1">
            <UserRoundCheck aria-hidden className="size-3.5" />
            {he.stage.personaChip}
          </span>
        </button>
      )}
    >
      <div className="flex items-start gap-2 border-b border-line ps-4 pe-1 pt-1">
        <div className="flex min-w-0 flex-1 flex-col pt-2.5 pb-2">
          <p id={titleId} className="text-base font-semibold text-ink">
            {he.stage.personaTitle}
          </p>
          <UpdatedAt ms={persona.updatedAt} />
        </div>
        <IconButton aria-label={he.common.close} size="sm" onClick={() => setOpen(false)}>
          <X aria-hidden />
        </IconButton>
      </div>
      {text ? (
        <div
          tabIndex={0}
          role="region"
          aria-label={he.stage.personaTextLabel}
          dir={textDir(text)}
          className="scrollbar-thin max-h-[min(18rem,50vh)] overflow-y-auto whitespace-pre-wrap break-anywhere px-4 pb-4 pt-1 text-start text-sm leading-6 text-ink"
        >
          {text}
        </div>
      ) : (
        <p className="px-4 pb-4 pt-1 text-sm text-muted">{he.stage.personaEmpty}</p>
      )}
    </Popover>
  );
}

/** Own component so the clock is read only while the panel is open (never during prerender). */
function UpdatedAt({ ms }: { ms: number }) {
  return <p className="text-xs text-faint">{he.stage.personaUpdated(relativeDay(ms))}</p>;
}
