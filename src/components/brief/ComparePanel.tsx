"use client";

import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";
import { textDir } from "@/components/ui/bidi";
import { clean } from "./draft";

export interface ComparePanelProps {
  /** Who saved the newer version. */
  name: string;
  /** Their text for this field (or a sentence describing their source choice). */
  text: string;
  onTake: () => void;
  onKeep: () => void;
  /** Accessible name of the field, so the buttons say which field they act on. */
  fieldLabel: string;
}

/**
 * A teammate's saved text for one field, next to the user's own (md+) or under it (phones).
 * Read-only: the user takes it whole or keeps editing their own. Nothing merges by itself.
 */
export function ComparePanel({ name, text, onTake, onKeep, fieldLabel }: ComparePanelProps) {
  const b = he.brief;
  const body = clean(text);
  // The panel (and the pressed button) disappears: keep focus on the field it belonged to, so
  // keyboard users stay where they were (the textarea, or the chosen source).
  const choose = (e: React.MouseEvent<HTMLButtonElement>, act: () => void) => {
    const field = e.currentTarget.closest<HTMLElement>("[data-brief-field]");
    act();
    window.requestAnimationFrame(() =>
      field?.querySelector<HTMLElement>("textarea, input:checked, input")?.focus(),
    );
  };
  return (
    <div
      role="group"
      aria-label={`${fieldLabel}: ${b.theirs(name)}`}
      className="flex min-w-0 flex-col gap-3 rounded-md border border-primary/40 bg-primary-soft/60 p-3"
    >
      <p className="text-xs font-semibold text-primary-ink break-anywhere">{b.theirs(name)}</p>
      {body ? (
        <p
          dir={textDir(body)}
          className="max-h-64 overflow-y-auto whitespace-pre-line text-start text-sm text-ink break-anywhere scrollbar-thin"
        >
          {body}
        </p>
      ) : (
        <p className="text-sm text-muted">{b.theirsEmpty}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={(e) => choose(e, onTake)}>
          {b.takeTheirs}
        </Button>
        <Button variant="ghost" onClick={(e) => choose(e, onKeep)}>
          {b.keepMine}
        </Button>
      </div>
    </div>
  );
}
