// Pure editing state behind useWireframeDraft (kept apart so it can be unit tested).

import { setText, type OpErrorCode, type TextTarget } from "@/lib/wireframe/ops";
import type { WireframeSpec } from "@/lib/wireframe/types";

export const targetKey = (t: TextTarget) =>
  t.kind === "title"
    ? "title"
    : t.kind === "item"
      ? `${t.id}.items.${t.index}`
      : `${t.id}.${t.field}`;

/** Specs are compared by value: a parent may pass an equal spec as a new object. */
export const specKey = (spec: WireframeSpec) => JSON.stringify(spec);

export interface DraftState {
  base: WireframeSpec;
  baseKey: string;
  /** Always a valid spec: the last edit that passed the validator. */
  spec: WireframeSpec;
  /** What each touched field shows, as typed (may be invalid, untrimmed). */
  drafts: Record<string, string>;
  errors: Record<string, OpErrorCode>;
  /** Key of the spec last handed to onSave, until that save comes back as the new base. */
  sentKey: string | null;
  /** A different spec arrived while there were unsaved edits; the edits were kept. */
  replaced: boolean;
}

export const freshDraft = (base: WireframeSpec, baseKey = specKey(base)): DraftState => ({
  base,
  baseKey,
  spec: base,
  drafts: {},
  errors: {},
  sentKey: null,
  replaced: false,
});

export const hasErrors = (s: DraftState) => Object.keys(s.errors).length > 0;
export const isChanged = (s: DraftState) => specKey(s.spec) !== s.baseKey;
/** Something differs from the saved spec (also typed-but-invalid text). */
export const isDirty = (s: DraftState) => isChanged(s) || hasErrors(s);

/**
 * A new `base` arrived from the parent. Unsaved edits are never dropped silently:
 * - the same spec by value (new object identity): nothing changes;
 * - the draft has nothing unsaved, or already equals the new base: start from it;
 * - it is the spec we just saved, and the user kept editing meanwhile: keep those edits as
 *   unsaved changes on top of it;
 * - any other spec while there are unsaved edits: keep the edits and flag `replaced`, so the
 *   editor can say that saving overwrites the newer version and discarding loads it.
 */
export function rebase(s: DraftState, base: WireframeSpec, baseKey = specKey(base)): DraftState {
  if (baseKey === s.baseKey) return s.base === base ? s : { ...s, base };
  const caughtUp = specKey(s.spec) === baseKey && !hasErrors(s);
  if (caughtUp || !isDirty(s)) return freshDraft(base, baseKey);
  const ours = s.sentKey === baseKey;
  return { ...s, base, baseKey, sentKey: null, replaced: !ours };
}

/** A text edit: a valid one updates the spec, an invalid one keeps the typed text and its error. */
export function applyEdit(s: DraftState, t: TextTarget, text: string): DraftState {
  const key = targetKey(t);
  const result = setText(s.spec, t, text);
  const errors = { ...s.errors };
  if (result.ok) delete errors[key];
  else errors[key] = result.errors[0]?.code ?? "bad_value";
  return {
    ...s,
    spec: result.ok ? result.spec : s.spec,
    drafts: { ...s.drafts, [key]: text },
    errors,
  };
}
