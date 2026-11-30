"use client";

import { useCallback, useState } from "react";
import {
  getText,
  moveComponent,
  setText,
  type OpErrorCode,
  type TextTarget,
} from "@/lib/wireframe/ops";
import type { WireframeSpec } from "@/lib/wireframe/types";

export const targetKey = (t: TextTarget) =>
  t.kind === "title"
    ? "title"
    : t.kind === "item"
      ? `${t.id}.items.${t.index}`
      : `${t.id}.${t.field}`;

interface DraftState {
  base: WireframeSpec;
  /** Always a valid spec: the last edit that passed the validator. */
  spec: WireframeSpec;
  /** What each touched field shows, as typed (may be invalid, untrimmed). */
  drafts: Record<string, string>;
  errors: Record<string, OpErrorCode>;
}

const fresh = (base: WireframeSpec): DraftState => ({ base, spec: base, drafts: {}, errors: {} });

/**
 * Editing state for WireframeEditor. Text edits go through `setText`: a valid edit updates the
 * spec, an invalid one keeps the typed text in the field with its error and leaves the spec as it
 * was. Moves go through `moveComponent`. A new `base` (after a save) resets everything.
 */
export function useWireframeDraft(base: WireframeSpec) {
  const [state, setState] = useState<DraftState>(() => fresh(base));
  if (state.base !== base) setState(fresh(base));
  const current = state.base === base ? state : fresh(base);

  const value = (t: TextTarget) => current.drafts[targetKey(t)] ?? getText(current.spec, t) ?? "";

  const edit = useCallback((t: TextTarget, text: string) => {
    setState((s) => {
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
    });
  }, []);

  /** Returns the moved spec, or null when the move is not possible. */
  const move = (id: string, direction: -1 | 1): WireframeSpec | null => {
    const result = moveComponent(current.spec, id, direction);
    if (!result.ok) return null;
    setState((s) => ({ ...s, spec: result.spec }));
    return result.spec;
  };

  const discard = useCallback(() => setState((s) => fresh(s.base)), []);

  const hasErrors = Object.keys(current.errors).length > 0;
  const changed = JSON.stringify(current.spec) !== JSON.stringify(current.base);
  const dirty = changed || hasErrors;

  return {
    spec: current.spec,
    errors: current.errors,
    value,
    edit,
    move,
    discard,
    hasErrors,
    /** Something differs from the saved spec (also typed-but-invalid text). */
    dirty,
    canSave: changed && !hasErrors,
  };
}
