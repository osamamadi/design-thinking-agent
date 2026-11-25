"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { he } from "@/i18n/he";
import type { PersonaArtifact, ProblemArtifact, ValuesArtifact } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { sortValues } from "./logic";

/** Long personas fold after a few lines; the toggle is a plain disclosure (nothing is editable). */
const FOLD_CHARS = 260;

export function PersonaBody({ persona }: { persona: PersonaArtifact }) {
  const [open, setOpen] = useState(false);
  const text = persona.content.trim();
  if (!text) return <p className="text-sm text-muted">{he.artifacts.personaBlank}</p>;
  const long = text.length > FOLD_CHARS;
  return (
    <div className="flex flex-col items-start gap-1 rounded-md bg-stage-empathy-soft px-4 py-3">
      <p
        dir={textDir(text)}
        className={`w-full whitespace-pre-wrap text-start text-sm leading-6 text-ink break-anywhere ${
          long && !open ? "line-clamp-5" : ""
        }`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="-ms-2 min-h-11 rounded-sm px-2 text-sm font-medium text-stage-empathy-ink underline-offset-4 hover:underline"
        >
          {open ? he.artifacts.showLess : he.artifacts.showMore}
        </button>
      )}
    </div>
  );
}

/** The team's own HMW sentence is the loudest text in the panel; its value and stakeholder sit under it. */
export function ProblemBody({ problem }: { problem: ProblemArtifact }) {
  const hmw = problem.hmw.trim();
  return (
    <div className="flex flex-col gap-3">
      <blockquote
        aria-label={he.artifacts.hmwLabel}
        dir={textDir(hmw)}
        className="rounded-md border-2 border-stage-define/50 bg-stage-define-soft px-4 py-3 text-start text-lg font-semibold leading-7 text-ink break-anywhere"
      >
        {hmw}
      </blockquote>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-faint">{he.artifacts.mainValue}</dt>
        <dd dir={textDir(problem.mainValue)} className="text-start text-ink break-anywhere">
          {problem.mainValue}
        </dd>
        <dt className="text-faint">{he.artifacts.stakeholder}</dt>
        <dd dir={textDir(problem.stakeholder)} className="text-start text-ink break-anywhere">
          {problem.stakeholder}
        </dd>
      </dl>
    </div>
  );
}

/** Values as a ranked list: the number IS the priority the team gave. */
export function ValuesBody({ values }: { values: ValuesArtifact }) {
  const items = sortValues(values.items);
  return (
    <ol className="flex flex-col divide-y divide-line">
      {items.map((item, i) => (
        <li key={`${item.priority}-${i}`} className="flex gap-3 py-2 first:pt-0 last:pb-0">
          <span
            aria-hidden
            className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-xs border border-stage-define-ink/40 text-xs font-bold tabular-nums text-stage-define-ink"
          >
            {item.priority}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="sr-only">{he.artifacts.priority(item.priority)}</span>
            <span dir={textDir(item.value)} className="text-start text-sm text-ink break-anywhere">
              {item.value}
            </span>
            {item.stakeholder.trim() && (
              <span className="inline-flex max-w-full items-center gap-1 self-start text-xs text-muted">
                <UserRound aria-hidden className="size-3.5 shrink-0" />
                <span className="sr-only">{he.artifacts.stakeholder}: </span>
                <bdi className="min-w-0 break-anywhere">{item.stakeholder}</bdi>
              </span>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
