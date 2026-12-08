"use client";

import { useEffect, useState } from "react";
import { messageLength } from "@/lib/chat/validate";
import type {
  Brief,
  BriefContent,
  BriefErrorCode,
  BriefField,
  BriefSaveInput,
  BriefSaveResult,
  RemovedContacts,
} from "@/lib/types";
import {
  briefLength,
  changedKeys,
  contentOf,
  isDirty,
  mergeIncoming,
  restoreDraft,
  saveInputOf,
  takeKey,
  type BriefKey,
} from "./draft";
import { clearDraft, readDraft, writeDraft } from "./draft-storage";

/** "restored": a stored draft came back and the saved brief had moved on since. */
export type Incoming = { brief: Brief; reason: "conflict" | "teammate" | "restored" };
export type SaveOutcome =
  | { kind: "saved"; version: number; removed: RemovedContacts }
  | { kind: "error"; code: BriefErrorCode };

interface State {
  /** The version the draft builds on; its id is the next save's `baseVersionId`. */
  base: Brief | null;
  draft: BriefContent;
  /** Keys still waiting for "take theirs" / "keep mine". */
  compare: BriefKey[];
  incoming: Incoming | null;
  /** A teammate's save replaced an untouched form (short notice only). */
  quiet: Brief | null;
  /**
   * Fields filled in from a newer version because only it changed them: named in the notice and
   * marked on the field until the next successful save or the next incoming version.
   */
  auto: BriefKey[];
  /** The draft came back from storage (note + "discard"). */
  restored: boolean;
  outcome: SaveOutcome | null;
  saving: boolean;
  /** Characters pasted into the draft since the last save; kept with a stored draft. */
  pasted: number;
}

function withIncoming(s: State, next: Brief, reason: Incoming["reason"]): State {
  // Open comparisons stay open (never dropped), showing the newest text.
  const r = mergeIncoming(s.draft, contentOf(s.base), contentOf(next), s.compare);
  return {
    ...s,
    base: next,
    draft: r.draft,
    compare: r.compare,
    auto: r.auto,
    quiet: null,
    incoming: { brief: next, reason },
  };
}

/**
 * Form state for the brief. Never loses typed text: a teammate's newer version (a refused save or
 * a save while the form is open) only fills fields the user did not touch, names them, and lists
 * the rest for a side-by-side choice. Unsaved text is also kept in sessionStorage (`storageKey`)
 * and restored when the page opens again. `initialDraft` is for the /dev lab only.
 */
export function useBriefDraft(
  brief: Brief | null,
  onSave: (input: BriefSaveInput) => Promise<BriefSaveResult>,
  options: { initialDraft?: Partial<BriefContent>; storageKey?: string | null } = {},
) {
  const { initialDraft, storageKey = null } = options;
  const [s, setS] = useState<State>(() => initialState(brief, initialDraft, storageKey));

  // A newer version arrived through the hook (a teammate saved): adjust state while rendering
  // (no effect). Our own save is ignored while `saving` and then becomes `base`, so it never
  // shows up as "new". Briefs are never deleted, so null is ignored.
  const [seen, setSeen] = useState(brief);
  if (brief !== seen) {
    setSeen(brief);
    if (brief)
      setS((prev) => {
        if (prev.saving || prev.base?.versionId === brief.versionId) return prev;
        if (prev.base && brief.versionNumber < prev.base.versionNumber) return prev;
        if (!isDirty(prev.draft, contentOf(prev.base)))
          return {
            ...prev,
            base: brief,
            draft: contentOf(brief),
            quiet: brief,
            compare: [],
            incoming: null,
            auto: changedKeys(contentOf(prev.base), contentOf(brief)),
          };
        return withIncoming(prev, brief, "teammate");
      });
  }

  const dirty = isDirty(s.draft, contentOf(s.base));
  const hasUnresolved = s.compare.length > 0;
  // Keep the unsaved draft (with the version it started from, its open comparisons and the
  // pasted count) until it is saved or discarded.
  useEffect(() => {
    if (!storageKey) return;
    if (dirty)
      writeDraft(storageKey, {
        draft: s.draft,
        base: contentOf(s.base),
        baseVersionId: s.base?.versionId ?? null,
        compare: s.compare,
        pasted: s.pasted,
      });
    else clearDraft(storageKey);
  }, [storageKey, dirty, s.draft, s.base, s.compare, s.pasted]);

  const edit = (patch: Partial<BriefContent>) =>
    setS((prev) => ({ ...prev, draft: { ...prev.draft, ...patch }, outcome: null }));

  const resolve = (key: BriefKey, take: boolean) =>
    setS((prev) => {
      const draft =
        take && prev.incoming
          ? takeKey(prev.draft, contentOf(prev.incoming.brief), key)
          : prev.draft;
      return { ...prev, draft, compare: prev.compare.filter((k) => k !== key) };
    });

  /** Drops the restored draft: the form shows the saved version again. */
  const discard = () => {
    clearDraft(storageKey);
    setS((prev) => ({
      ...prev,
      draft: contentOf(prev.base),
      compare: [],
      auto: [],
      incoming: null,
      restored: false,
      pasted: 0,
    }));
  };

  /**
   * Saving is impossible while a comparison is unresolved (it would overwrite the teammate's
   * text without a choice): the UI disables the button, and this refuses too.
   */
  const save = async () => {
    const input = saveInputOf(s);
    if (!input) return;
    setS((prev) => ({ ...prev, saving: true, outcome: null }));
    const res = await onSave(input);
    if (res.ok) {
      setS((prev) => ({
        ...prev,
        saving: false,
        pasted: 0,
        base: res.brief,
        draft: contentOf(res.brief),
        compare: [],
        incoming: null,
        quiet: null,
        auto: [],
        restored: false,
        outcome: { kind: "saved", version: res.brief.versionNumber, removed: res.removed },
      }));
    } else if (res.code === "conflict") {
      setS((prev) => withIncoming({ ...prev, saving: false }, res.current, "conflict"));
    } else {
      setS((prev) => ({ ...prev, saving: false, outcome: { kind: "error", code: res.code } }));
    }
  };

  return {
    ...s,
    dirty,
    hasUnresolved,
    length: briefLength(s.draft),
    edit,
    setField: (key: BriefField, value: string) => {
      const patch: Partial<BriefContent> = {};
      patch[key] = value;
      edit(patch);
    },
    resolve,
    discard,
    save,
    onPaste: (text: string) => {
      const length = messageLength(text);
      if (length > 0) setS((prev) => ({ ...prev, pasted: prev.pasted + length }));
    },
  };
}

function initialState(
  brief: Brief | null,
  initialDraft: Partial<BriefContent> | undefined,
  storageKey: string | null,
): State {
  const state: State = {
    base: brief,
    draft: { ...contentOf(brief), ...initialDraft },
    compare: [],
    incoming: null,
    quiet: null,
    auto: [],
    restored: false,
    outcome: null,
    saving: false,
    pasted: 0,
  };
  const stored = readDraft(storageKey);
  const r = stored && restoreDraft(stored, brief);
  if (!r) return state;
  return {
    ...state,
    draft: r.draft,
    compare: r.compare,
    auto: r.auto,
    restored: true,
    pasted: stored.pasted,
    // The comparison shows the saved version next to the draft: needed when the brief moved on,
    // and for comparisons that were still open when the draft was stored.
    incoming: (r.moved || r.compare.length > 0) && brief ? { brief, reason: "restored" } : null,
  };
}
