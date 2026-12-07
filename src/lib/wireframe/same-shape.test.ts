import { describe, expect, it } from "vitest";
import { moveComponent, setText } from "./ops";
import { checkSameShape } from "./same-shape";
import { validateWireframe } from "./schema";
import type { WireframeSpec } from "./types";

const valid = (input: unknown): WireframeSpec => {
  const result = validateWireframe(input);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.spec;
};

const BASE = valid({
  title: "הזמנת חדר",
  components: [
    { type: "header", text: "הזמנת חדר" },
    { type: "input", label: "שעה", inputType: "select", placeholder: "בחרו" },
    {
      type: "row",
      children: [
        { type: "button", label: "להזמין", variant: "primary" },
        { type: "button", label: "ביטול", variant: "secondary" },
      ],
    },
    { type: "list", items: ["חדר 1", "חדר 2"], title: "חדרים" },
    { type: "nav_bar", items: ["בית", "הזמנות"], activeIndex: 0 },
  ],
});
const edit = (mutate: (s: WireframeSpec & { components: Record<string, unknown>[] }) => void) => {
  const copy = structuredClone(BASE) as WireframeSpec & { components: Record<string, unknown>[] };
  mutate(copy);
  return valid(copy);
};

describe("checkSameShape", () => {
  it("accepts edits the editor makes: texts, items by index, optional text removed, order", () => {
    let next = BASE;
    for (const op of [
      (s: WireframeSpec) => setText(s, { kind: "title" }, "חדר שקט"),
      (s: WireframeSpec) => setText(s, { kind: "field", id: "c2", field: "label" }, "באיזו שעה?"),
      (s: WireframeSpec) => setText(s, { kind: "field", id: "c2", field: "placeholder" }, ""),
      (s: WireframeSpec) => setText(s, { kind: "item", id: "c6", index: 1 }, "חדר שקט 2"),
      (s: WireframeSpec) => moveComponent(s, "c1", 1),
      (s: WireframeSpec) => moveComponent(s, "c5", -1),
    ]) {
      const result = op(next);
      if (!result.ok) throw new Error(JSON.stringify(result.errors));
      next = result.spec;
    }
    expect(checkSameShape(BASE, next)).toEqual({ ok: true });
    expect(checkSameShape(BASE, BASE)).toEqual({ ok: true });
  });

  it("refuses an added, removed or retyped component", () => {
    const added = edit((s) => s.components.splice(1, 0, { type: "text", text: "חדש" }));
    expect(checkSameShape(BASE, added)).toMatchObject({ ok: false, problem: "added_or_removed" });
    const removed = edit((s) => s.components.splice(0, 1));
    expect(checkSameShape(BASE, removed)).toMatchObject({ ok: false, problem: "added_or_removed" });
    const retyped = edit((s) => {
      s.components[0] = { id: "c1", type: "text", text: "הזמנת חדר" };
    });
    expect(checkSameShape(BASE, retyped)).toEqual({ ok: false, problem: "retyped", id: "c1" });
    const renamedId = edit((s) => {
      s.components[0].id = "c99";
    });
    expect(checkSameShape(BASE, renamedId)).toMatchObject({
      ok: false,
      problem: "added_or_removed",
    });
  });

  it("refuses a child moved out of its row and changed settings or item counts", () => {
    const out = edit((s) => {
      const row = s.components[2] as unknown as { children: Record<string, unknown>[] };
      const child = row.children.pop() as Record<string, unknown>;
      row.children.push({ type: "text", text: "מילוי" });
      s.components.splice(0, 0, child);
    });
    expect(checkSameShape(BASE, out).ok).toBe(false);
    const variant = edit((s) => {
      const row = s.components[2] as unknown as { children: Record<string, unknown>[] };
      row.children[0].variant = "secondary";
    });
    expect(checkSameShape(BASE, variant)).toEqual({
      ok: false,
      problem: "changed_setting",
      id: "c4",
    });
    const inputType = edit((s) => {
      s.components[1].inputType = "text";
    });
    expect(checkSameShape(BASE, inputType)).toMatchObject({ problem: "changed_setting" });
    const active = edit((s) => {
      s.components[4].activeIndex = 1;
    });
    expect(checkSameShape(BASE, active)).toMatchObject({ problem: "changed_setting" });
    const items = edit((s) => {
      (s.components[3].items as string[]).push("חדר 3");
    });
    expect(checkSameShape(BASE, items)).toMatchObject({ problem: "changed_item_count" });
  });
});
