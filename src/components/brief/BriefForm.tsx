"use client";

import { ShieldAlert } from "lucide-react";
import { he } from "@/i18n/he";
import type { Brief, BriefContent, BriefSaveInput, BriefSaveResult } from "@/lib/types";
import { BriefFieldInput } from "./BriefFieldInput";
import { BriefFooter } from "./BriefFooter";
import { IncomingNotice, IntroNotice, QuietNotice, RestoredNotice } from "./BriefNotices";
import { ComparePanel } from "./ComparePanel";
import { SourcePicker } from "./SourcePicker";
import { contentOf, isEmptyContent, type BriefKey } from "./draft";
import { useBriefDraft } from "./useBriefDraft";
import { useUnsavedGuard } from "./useUnsavedGuard";
import { useStickyBar } from "@/components/wireframe/useStickyBar";

export interface BriefFormProps {
  /** The current saved version (null = the team has none yet). */
  brief: Brief | null;
  onSave: (input: BriefSaveInput) => Promise<BriefSaveResult>;
  myUid?: string | null;
  /** /dev only: start with these edits (over limit, teammate-saved demos). */
  initialDraft?: Partial<BriefContent>;
  /** sessionStorage key for the unsaved draft (see draftKey); null = not kept. */
  storageKey?: string | null;
}

// The prompt's order: the source sits right before the notes.
const BEFORE_SOURCE = ["customer", "stakeholders", "problems", "findings", "unknowns"] as const;

/**
 * The brief as one sheet: privacy warning first, the six fields with the source, then a sticky
 * footer with the counter and Save. Typed text is never dropped (see useBriefDraft).
 */
export function BriefForm(props: BriefFormProps) {
  const { brief, onSave, myUid, initialDraft, storageKey } = props;
  const f = useBriefDraft(brief, onSave, { initialDraft, storageKey });
  const b = he.brief;
  useUnsavedGuard(f.dirty, b.leaveConfirm);
  // Keyboard focus never hides under the sticky footer (its height goes to --wf-bar).
  const { sectionRef, barRef } = useStickyBar<HTMLFormElement, HTMLDivElement>();
  // Track A's hook exposes `hasUnresolved` (save is refused while it is true) and the pasted count
  // kept with a restored draft; read them when present, so this form works with both versions.
  const unresolved =
    "hasUnresolved" in f && typeof f.hasUnresolved === "boolean"
      ? f.hasUnresolved
      : f.compare.length > 0;
  const pasted = "pastedChars" in f && typeof f.pastedChars === "number" ? f.pastedChars : 0;

  const theirName = f.incoming?.brief.savedByName || he.chat.teammate;
  const theirs = f.incoming ? contentOf(f.incoming.brief) : null;
  const compareFor = (key: BriefKey, label: string) =>
    theirs && f.compare.includes(key) ? (
      <ComparePanel
        name={theirName}
        fieldLabel={label}
        text={key === "source" ? b.sourceTheirs(b.sources[theirs.source]) : theirs[key]}
        onTake={() => f.resolve(key, true)}
        onKeep={() => f.resolve(key, false)}
      />
    ) : undefined;

  const field = (key: (typeof BEFORE_SOURCE)[number] | "notes") => (
    <BriefFieldInput
      key={key}
      field={key}
      value={f.draft[key]}
      onChange={(v) => f.setField(key, v)}
      onPaste={f.onPaste}
      disabled={f.saving}
      compare={compareFor(key, b.fields[key].label)}
      updated={f.auto.includes(key)}
    />
  );

  return (
    <form
      ref={sectionRef}
      aria-label={b.formLabel}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!unresolved) void f.save();
      }}
      className="flex flex-col rounded-lg border border-line bg-surface shadow-1 [&_*]:scroll-mb-[calc(var(--wf-bar,7rem)+1rem)]"
    >
      <div className="flex flex-col gap-7 px-4 pb-8 pt-5 sm:px-7 sm:pt-7">
        {f.incoming ? (
          <IncomingNotice
            incoming={f.incoming}
            name={theirName}
            open={f.compare.length}
            auto={f.auto}
            myUid={myUid}
            onDiscard={f.restored ? f.discard : undefined}
            pasted={pasted}
          />
        ) : f.restored ? (
          <RestoredNotice onDiscard={f.discard} pasted={pasted} />
        ) : f.quiet ? (
          <QuietNotice brief={f.quiet} auto={f.auto} />
        ) : (
          !f.base && <IntroNotice />
        )}

        <div className="flex gap-3 rounded-md bg-stage-define-soft px-4 py-3 text-stage-define-ink">
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold">{b.privacyTitle}</p>
            <p className="text-sm">{b.privacyBody}</p>
          </div>
        </div>

        {BEFORE_SOURCE.map(field)}
        <div className="flex flex-col gap-2">
          <SourcePicker
            value={f.draft.source}
            onChange={(source) => f.edit({ source })}
            disabled={f.saving}
            compare={compareFor("source", b.sourceLegend)}
            updated={f.auto.includes("source")}
          />
          <p className="text-xs text-faint">{b.qualifyHint}</p>
        </div>
        {field("notes")}
      </div>

      <BriefFooter
        ref={barRef}
        unresolved={unresolved}
        brief={f.base}
        myUid={myUid}
        length={f.length}
        empty={isEmptyContent(f.draft)}
        dirty={f.dirty}
        saving={f.saving}
        outcome={f.outcome}
      />
    </form>
  );
}
