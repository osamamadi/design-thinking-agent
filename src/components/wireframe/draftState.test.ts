import { describe, expect, it } from "vitest";
import { moveComponent } from "@/lib/wireframe/ops";
import { SAMPLES } from "@/lib/wireframe/samples";
import { validateWireframe } from "@/lib/wireframe/schema";
import type { WireframeSpec } from "@/lib/wireframe/types";
import {
  applyEdit,
  freshDraft,
  isChanged,
  isDirty,
  rebase,
  specKey,
  type DraftState,
} from "./draftState";

function load(id: keyof typeof SAMPLES): WireframeSpec {
  const r = validateWireframe(SAMPLES[id]);
  if (!r.ok) throw new Error(id);
  return r.spec;
}

const title = { kind: "title" } as const;
const label = { kind: "field", id: "c3", field: "label" } as const;
const sent = (s: DraftState): DraftState => ({ ...s, sentKey: specKey(s.spec) });

describe("rebase", () => {
  it("keeps everything when an equal spec arrives as a new object", () => {
    const base = load("form");
    const edited = applyEdit(freshDraft(base), title, "טיוטה");
    const next = rebase(edited, structuredClone(base));
    expect(next.spec).toBe(edited.spec);
    expect(next.drafts).toBe(edited.drafts);
    expect(isDirty(next)).toBe(true);
    expect(next.replaced).toBe(false);
  });

  it("after a save with no later edits, starts clean from the saved spec", () => {
    const base = load("form");
    const s = sent(applyEdit(freshDraft(base), title, "חדש"));
    const next = rebase(s, structuredClone(s.spec));
    expect(isDirty(next)).toBe(false);
    expect(next.drafts).toEqual({});
  });

  it("keeps edits typed while the save was in flight as unsaved changes", () => {
    const base = load("form");
    const saving = sent(applyEdit(freshDraft(base), title, "נשמר"));
    const savedSpec = structuredClone(saving.spec);
    const typedMeanwhile = applyEdit(saving, label, "תווית חדשה");
    const next = rebase(typedMeanwhile, savedSpec);
    expect(next.spec.title).toBe("נשמר");
    expect(next.spec.components[2]).toMatchObject({ label: "תווית חדשה" });
    expect(next.baseKey).toBe(specKey(savedSpec));
    expect(isChanged(next)).toBe(true);
    expect(next.replaced).toBe(false);
  });

  it("keeps an invalid field typed during the save, with its error", () => {
    const base = load("form");
    const saving = sent(applyEdit(freshDraft(base), title, "נשמר"));
    const typedMeanwhile = applyEdit(saving, label, "   ");
    const next = rebase(typedMeanwhile, structuredClone(saving.spec));
    expect(next.errors).toEqual({ "c3.label": "empty" });
    expect(isDirty(next)).toBe(true);
  });

  it("keeps a move made during the save", () => {
    const base = load("list");
    const saving = sent(applyEdit(freshDraft(base), title, "נשמר"));
    const moved = moveComponent(saving.spec, "c1", 1);
    if (!moved.ok) throw new Error("move");
    const next = rebase({ ...saving, spec: moved.spec }, structuredClone(saving.spec));
    expect(next.spec.components.map((c) => c.id).slice(0, 2)).toEqual(["c2", "c1"]);
    expect(isChanged(next)).toBe(true);
  });

  it("adopts a different spec when nothing is unsaved", () => {
    const s = freshDraft(load("form"));
    const other = load("list");
    const next = rebase(s, other);
    expect(next.spec).toBe(other);
    expect(isDirty(next)).toBe(false);
  });

  it("never drops unsaved edits for a different spec, and flags it", () => {
    const s = applyEdit(freshDraft(load("form")), title, "העריכה שלי");
    const other = load("cards");
    const next = rebase(s, other);
    expect(next.spec.title).toBe("העריכה שלי");
    expect(next.base).toBe(other);
    expect(next.replaced).toBe(true);
    // Discard (freshDraft of the base) then loads the newer spec.
    expect(freshDraft(next.base).spec).toBe(other);
  });
});
