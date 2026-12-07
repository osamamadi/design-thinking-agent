// Is `next` an edit of `base` that the team's editor may make? (pure, docs/must-list-contract.md
// "POST /api/wireframe"). Allowed: text fields (title, labels, texts, captions, placeholders,
// list / nav items by index, optional texts added or removed) and the ORDER of components at the
// top level or inside their own row. Refused: adding, removing or retyping a component, moving a
// child out of its row, and changing an enum, an index or how many items a list has.
// Both specs must already have passed validateWireframe.
import { FIELDS, type WireframeComponent, type WireframeSpec } from "./types";

export type ShapeProblem =
  "added_or_removed" | "retyped" | "moved_between_rows" | "changed_setting" | "changed_item_count";

export type ShapeCheck = { ok: true } | { ok: false; problem: ShapeProblem; id?: string };

/** Every component by id, with the id of the row it sits in ("" = the top level). */
function index(spec: WireframeSpec): Map<string, { c: WireframeComponent; parent: string }> {
  const out = new Map<string, { c: WireframeComponent; parent: string }>();
  for (const c of spec.components) {
    out.set(c.id, { c, parent: "" });
    if (c.type === "row")
      for (const child of c.children) out.set(child.id, { c: child, parent: c.id });
  }
  return out;
}

/** The non-text fields of one component (enums, indexes, item counts) must stay as they were. */
function sameSettings(a: WireframeComponent, b: WireframeComponent): ShapeProblem | null {
  const ra = a as unknown as Record<string, unknown>;
  const rb = b as unknown as Record<string, unknown>;
  for (const [name, rule] of Object.entries(FIELDS[a.type])) {
    if (rule.kind === "enum" || rule.kind === "index") {
      if (ra[name] !== rb[name]) return "changed_setting";
    }
    if (rule.kind === "items") {
      const la = Array.isArray(ra[name]) ? (ra[name] as unknown[]).length : 0;
      const lb = Array.isArray(rb[name]) ? (rb[name] as unknown[]).length : 0;
      if (la !== lb) return "changed_item_count";
    }
  }
  return null;
}

export function checkSameShape(base: WireframeSpec, next: WireframeSpec): ShapeCheck {
  const before = index(base);
  const after = index(next);
  if (before.size !== after.size) return { ok: false, problem: "added_or_removed" };
  for (const [id, b] of before) {
    const a = after.get(id);
    if (!a) return { ok: false, problem: "added_or_removed", id };
    if (a.c.type !== b.c.type) return { ok: false, problem: "retyped", id };
    if (a.parent !== b.parent) return { ok: false, problem: "moved_between_rows", id };
    const problem = sameSettings(b.c, a.c);
    if (problem) return { ok: false, problem, id };
  }
  return { ok: true };
}
