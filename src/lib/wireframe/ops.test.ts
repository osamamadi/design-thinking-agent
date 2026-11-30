import { describe, expect, it } from "vitest";
import { getText, movablePlace, moveComponent, setText } from "./ops";
import { SAMPLES, fill } from "./samples";
import { validateWireframe } from "./schema";
import type { WireframeSpec } from "./types";

function load(id: keyof typeof SAMPLES): WireframeSpec {
  const r = validateWireframe(SAMPLES[id]);
  if (!r.ok) throw new Error(id);
  return r.spec;
}

const ids = (spec: WireframeSpec) => spec.components.map((c) => c.id);

describe("setText", () => {
  it("changes the title, a field, a list item and a nav item without touching the input", () => {
    const spec = load("list");
    const before = structuredClone(spec);
    let r = setText(spec, { kind: "title" }, "  מסך חדש ");
    expect(r.ok && r.spec.title).toBe("מסך חדש");
    r = setText(spec, { kind: "field", id: "c1", field: "text" }, "כותרת אחרת");
    expect(r.ok && getText(r.spec, { kind: "field", id: "c1", field: "text" })).toBe("כותרת אחרת");
    r = setText(spec, { kind: "item", id: "c3", index: 2 }, "פריט");
    expect(r.ok && getText(r.spec, { kind: "item", id: "c3", index: 2 })).toBe("פריט");
    r = setText(spec, { kind: "item", id: "c6", index: 0 }, "ראשי");
    expect(r.ok && getText(r.spec, { kind: "item", id: "c6", index: 0 })).toBe("ראשי");
    expect(spec).toEqual(before);
  });

  it("edits a card field inside a row", () => {
    const spec = load("cards");
    const r = setText(spec, { kind: "field", id: "c3", field: "buttonLabel" }, "זה שלי");
    expect(r.ok && getText(r.spec, { kind: "field", id: "c3", field: "buttonLabel" })).toBe(
      "זה שלי",
    );
  });

  it("refuses an empty required label and a too-long value", () => {
    const spec = load("form");
    const empty = setText(spec, { kind: "field", id: "c3", field: "label" }, "   ");
    expect(empty).toEqual({ ok: false, errors: [{ path: "components[2].label", code: "empty" }] });
    const long = setText(spec, { kind: "field", id: "c3", field: "label" }, fill("א", 41));
    expect(!long.ok && long.errors[0].code).toBe("too_long");
    const title = setText(spec, { kind: "title" }, "");
    expect(!title.ok && title.errors[0].code).toBe("empty");
  });

  it("a huge paste gets the field's too_long error, not the whole-spec too_large", () => {
    const spec = load("form");
    const huge = fill("א", 100_000);
    const targets = [
      { kind: "title" },
      { kind: "field", id: "c3", field: "label" },
      { kind: "item", id: "c3", index: 0 },
    ] as const;
    expect(setText(spec, targets[0], huge)).toMatchObject({ errors: [{ code: "too_long" }] });
    expect(setText(spec, targets[1], huge)).toMatchObject({ errors: [{ code: "too_long" }] });
    const list = load("list");
    expect(setText(list, targets[2], huge)).toMatchObject({ errors: [{ code: "too_long" }] });
    const quotes = '"'.repeat(50_000);
    expect(setText(spec, targets[1], quotes)).toMatchObject({ errors: [{ code: "too_long" }] });
  });

  it("stores the cleaned text", () => {
    const spec = load("form");
    const r = setText(spec, { kind: "field", id: "c3", field: "label" }, " \nשם‮ ");
    expect(r.ok && getText(r.spec, { kind: "field", id: "c3", field: "label" })).toBe("שם");
  });

  it("clearing an optional field removes it", () => {
    const spec = load("form");
    const r = setText(spec, { kind: "field", id: "c3", field: "placeholder" }, "");
    expect(r.ok && "placeholder" in r.spec.components[2]).toBe(false);
  });

  it("refuses unknown targets and non-text fields", () => {
    const spec = load("list");
    expect(setText(spec, { kind: "field", id: "nope", field: "text" }, "x")).toMatchObject({
      ok: false,
      errors: [{ code: "not_found" }],
    });
    expect(setText(spec, { kind: "field", id: "c1", field: "label" }, "x")).toMatchObject({
      errors: [{ code: "not_editable" }],
    });
    expect(setText(spec, { kind: "item", id: "c1", index: 0 }, "x")).toMatchObject({
      errors: [{ code: "not_editable" }],
    });
    expect(setText(spec, { kind: "item", id: "c3", index: 9 }, "x")).toMatchObject({
      errors: [{ code: "not_found" }],
    });
  });
});

describe("moveComponent", () => {
  it("moves a top-level component up and down", () => {
    const spec = load("list");
    const down = moveComponent(spec, "c1", 1);
    expect(down.ok && ids(down.spec)).toEqual(["c2", "c1", "c3", "c4", "c5", "c6"]);
    const up = moveComponent(spec, "c3", -1);
    expect(up.ok && ids(up.spec)).toEqual(["c1", "c3", "c2", "c4", "c5", "c6"]);
    expect(ids(spec)).toEqual(["c1", "c2", "c3", "c4", "c5", "c6"]);
  });

  it("moves a child within its row only", () => {
    const spec = load("cards");
    const r = moveComponent(spec, "c3", 1);
    if (!r.ok) throw new Error("expected ok");
    const row = r.spec.components[1];
    expect(row.type === "row" && row.children.map((c) => c.id)).toEqual(["c4", "c3", "c5"]);
    expect(r.spec.components).toHaveLength(spec.components.length);
  });

  it("keeps the nav bar in place and steps over it", () => {
    const spec = load("list");
    expect(moveComponent(spec, "c6", -1)).toMatchObject({ errors: [{ code: "cannot_move" }] });
    expect(moveComponent(spec, "c5", 1)).toMatchObject({ errors: [{ code: "cannot_move" }] });
    const navFirst: WireframeSpec = {
      ...spec,
      components: [spec.components[5], ...spec.components.slice(0, 5)],
    };
    const r = moveComponent(navFirst, "c1", -1);
    expect(r).toMatchObject({ errors: [{ code: "cannot_move" }] });
    const down = moveComponent(navFirst, "c1", 1);
    expect(down.ok && ids(down.spec)).toEqual(["c6", "c2", "c1", "c3", "c4", "c5"]);
    expect(movablePlace(navFirst, "c2")).toEqual({ place: 2, total: 5 });
  });

  it("refuses moves past either end and unknown ids", () => {
    const spec = load("cards");
    expect(moveComponent(spec, "c1", -1)).toMatchObject({ errors: [{ code: "cannot_move" }] });
    expect(moveComponent(spec, "c5", 1)).toMatchObject({ errors: [{ code: "cannot_move" }] });
    expect(moveComponent(spec, "zz", 1)).toMatchObject({ errors: [{ code: "not_found" }] });
  });
});
