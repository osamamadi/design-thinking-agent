"use client";

import { useRef, useState } from "react";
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
  cleanContent,
  contentOf,
  isDirty,
  mergeIncoming,
  takeKey,
  type BriefKey,
} from "./draft";

export type Incoming = { brief: Brief; reason: "conflict" | "teammate" };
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
  outcome: SaveOutcome | null;
  saving: boolean;
}

function withIncoming(s: State, next: Brief, reason: Incoming["reason"]): State {
  const r = mergeIncoming(s.draft, contentOf(s.base), contentOf(next));
  return {
    ...s,
    base: next,
    draft: r.draft,
    compare: r.compare,
    incoming: { brief: next, reason },
  };
}

/**
 * Form state for the brief. Never loses typed text: a teammate's newer version (a refused save or
 * a save while the form is open) only fills fields the user did not touch, and lists the rest
 * for a side-by-side choice. `initialDraft` is for the /dev lab only (start with edits).
 */
export function useBriefDraft(
  brief: Brief | null,
  onSave: (input: BriefSaveInput) => Promise<BriefSaveResult>,
  initialDraft?: Partial<BriefContent>,
) {
  const [s, setS] = useState<State>(() => ({
    base: brief,
    draft: { ...contentOf(brief), ...initialDraft },
    compare: [],
    incoming: null,
    quiet: null,
    outcome: null,
    saving: false,
  }));
  const pasted = useRef(0);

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
          return { ...prev, base: brief, draft: contentOf(brief), quiet: brief, compare: [] };
        return { ...withIncoming(prev, brief, "teammate"), quiet: null };
      });
  }

  const edit = (patch: Partial<BriefContent>) =>
    setS((prev) => ({ ...prev, draft: { ...prev.draft, ...patch }, outcome: null, quiet: null }));

  const resolve = (key: BriefKey, take: boolean) =>
    setS((prev) => {
      const draft =
        take && prev.incoming
          ? takeKey(prev.draft, contentOf(prev.incoming.brief), key)
          : prev.draft;
      return { ...prev, draft, compare: prev.compare.filter((k) => k !== key) };
    });

  const save = async () => {
    if (s.saving) return;
    const content = cleanContent(s.draft);
    const length = briefLength(content);
    const input: BriefSaveInput = {
      content,
      baseVersionId: s.base?.versionId ?? null,
      pasted: pasted.current > 0,
      pastedLength: Math.min(pasted.current, length),
    };
    setS((prev) => ({ ...prev, saving: true, outcome: null }));
    const res = await onSave(input);
    if (res.ok) {
      pasted.current = 0;
      setS((prev) => ({
        ...prev,
        saving: false,
        base: res.brief,
        draft: contentOf(res.brief),
        compare: [],
        incoming: null,
        quiet: null,
        outcome: { kind: "saved", version: res.brief.versionNumber, removed: res.removed },
      }));
    } else if (res.code === "conflict") {
      setS((prev) => ({ ...withIncoming({ ...prev, saving: false }, res.current, "conflict") }));
    } else {
      setS((prev) => ({ ...prev, saving: false, outcome: { kind: "error", code: res.code } }));
    }
  };

  return {
    ...s,
    dirty: isDirty(s.draft, contentOf(s.base)),
    length: briefLength(s.draft),
    edit,
    setField: (key: BriefField, value: string) => {
      const patch: Partial<BriefContent> = {};
      patch[key] = value;
      edit(patch);
    },
    resolve,
    save,
    onPaste: (text: string) => {
      pasted.current += messageLength(text);
    },
  };
}
