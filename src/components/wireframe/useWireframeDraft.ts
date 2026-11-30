"use client";

import { useCallback, useMemo, useState } from "react";
import { getText, moveComponent, type TextTarget } from "@/lib/wireframe/ops";
import type { WireframeSpec } from "@/lib/wireframe/types";
import {
  applyEdit,
  freshDraft,
  hasErrors,
  isChanged,
  isDirty,
  rebase,
  specKey,
  targetKey,
} from "./draftState";

export { targetKey };

/**
 * Editing state for WireframeEditor. Text edits go through `setText`: a valid edit updates the
 * spec, an invalid one keeps the typed text in the field with its error and leaves the spec as it
 * was. Moves go through `moveComponent`. A new `base` is merged by `rebase`: equal specs change
 * nothing, and unsaved edits (also those typed while a save was in flight) are never dropped.
 */
export function useWireframeDraft(base: WireframeSpec) {
  const baseKey = useMemo(() => specKey(base), [base]);
  const [state, setState] = useState(() => freshDraft(base, baseKey));
  // Adjust state during render when the parent passes another spec (no effect, no flash).
  const current = state.base === base ? state : rebase(state, base, baseKey);
  if (current !== state) setState(current);

  const value = (t: TextTarget) => current.drafts[targetKey(t)] ?? getText(current.spec, t) ?? "";

  const edit = useCallback((t: TextTarget, text: string) => {
    setState((s) => applyEdit(s, t, text));
  }, []);

  /** Returns the moved spec, or null when the move is not possible. */
  const move = (id: string, direction: -1 | 1): WireframeSpec | null => {
    const result = moveComponent(current.spec, id, direction);
    if (!result.ok) return null;
    setState((s) => ({ ...s, spec: result.spec }));
    return result.spec;
  };

  /** Remembers what was handed to onSave, so its return as the new base keeps later edits. */
  const markSent = useCallback((spec: WireframeSpec) => {
    setState((s) => ({ ...s, sentKey: specKey(spec) }));
  }, []);

  const discard = useCallback(() => setState((s) => freshDraft(s.base, s.baseKey)), []);

  const errorsFound = hasErrors(current);
  const changed = isChanged(current);

  return {
    spec: current.spec,
    errors: current.errors,
    value,
    edit,
    move,
    markSent,
    discard,
    hasErrors: errorsFound,
    /** Something differs from the saved spec (also typed-but-invalid text). */
    dirty: isDirty(current),
    canSave: changed && !errorsFound,
    /** A newer spec arrived while there were unsaved edits; the edits were kept. */
    replaced: current.replaced,
  };
}
