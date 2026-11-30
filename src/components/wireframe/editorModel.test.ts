import { describe, expect, it } from "vitest";
import { SAMPLES } from "@/lib/wireframe/samples";
import { validateWireframe } from "@/lib/wireframe/schema";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { moveLabels } from "./editorModel";

/** Every move button label, the way EditorList builds them. */
function allLabels(spec: WireframeSpec): string[] {
  const out: string[] = [];
  const movable = spec.components.filter((c) => c.type !== "nav_bar");
  movable.forEach((c, i) => {
    const { up, down } = moveLabels(c, i + 1);
    out.push(up, down);
    if (c.type === "row") {
      c.children.forEach((child, j) => {
        const l = moveLabels(child, j + 1, i + 1);
        out.push(l.up, l.down);
      });
    }
  });
  return out;
}

function valid(input: unknown): WireframeSpec {
  const r = validateWireframe(input);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.spec;
}

describe("moveLabels", () => {
  it("are unique in every sample", () => {
    for (const sample of Object.values(SAMPLES)) {
      const labels = allLabels(valid(sample));
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it("are unique for identical rows and identical truncated texts", () => {
    const long = "כפתור עם טקסט ארוך שנחתך כאן"; // 28 code points; names keep 24
    const button = (suffix: string) => ({
      type: "button",
      label: `${long}${suffix}`,
      variant: "primary",
    });
    const row = { type: "row", children: [button("1"), button("2")] };
    const spec = valid({
      title: "בדיקה",
      components: [row, row, button("3"), button("4"), { type: "header", text: "x" }],
    });
    const labels = allLabels(spec);
    expect(labels).toHaveLength(18); // 5 top-level slips and 4 row children, 2 buttons each
    expect(new Set(labels).size).toBe(labels.length);
  });
});
