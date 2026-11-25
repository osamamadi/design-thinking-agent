"use client";

import { UserRoundSearch } from "lucide-react";
import { he } from "@/i18n/he";
import type { PersonaArtifact } from "@/lib/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { textDir } from "@/components/ui/bidi";
import { Ago } from "./bits";

/** The persona pinned to the wall: an empathy-tinted note with a pin, as the team wrote it. */
export function PersonaNote({ persona }: { persona: PersonaArtifact | undefined }) {
  if (!persona) {
    return (
      <EmptyState
        compact
        art={<UserRoundSearch className="size-8 text-faint" />}
        title={he.admin.personaEmpty}
      />
    );
  }
  const text = persona.content.trim();
  return (
    <figure className="relative mx-auto mt-3 flex w-full max-w-2xl flex-col gap-3 rounded-md bg-stage-empathy-soft px-5 pb-5 pt-7 shadow-note motion-safe:rotate-[0.6deg] sm:px-7">
      <span
        aria-hidden
        className="absolute -top-2 start-1/2 size-4 rounded-full bg-stage-empathy shadow-note ltr:-translate-x-1/2 rtl:translate-x-1/2"
      />
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-lg font-semibold text-stage-empathy-ink">
          {he.admin.personaTitle}
        </span>
        <span className="text-xs text-muted">
          {he.admin.personaVersion(persona.version)}, {he.admin.personaUpdated}{" "}
          <Ago ms={persona.updatedAt} />
        </span>
      </figcaption>
      {text ? (
        <p
          dir={textDir(text)}
          className="whitespace-pre-wrap text-start text-base leading-7 text-ink break-anywhere"
        >
          {text}
        </p>
      ) : (
        <p className="text-sm text-muted">{he.admin.personaBlank}</p>
      )}
    </figure>
  );
}
