import { describe, expect, it } from "vitest";
import { countComponents, wireframeOutline } from "./outline";
import { SAMPLES } from "./samples";
import { validateWireframe } from "./schema";

describe("wireframe outline", () => {
  it("counts top-level components and row children", () => {
    const result = validateWireframe({
      title: "t",
      components: [
        { type: "header", text: "a" },
        {
          type: "row",
          children: [
            { type: "image", caption: "b" },
            { type: "card", title: "c" },
          ],
        },
      ],
    });
    if (!result.ok) throw new Error("invalid");
    expect(countComponents(result.spec)).toBe(4);
    expect(wireframeOutline(result.spec)).toBe("Title: t | header: a | row: image: b; card: c");
  });

  it("is capped (the worst-case sample stays under the cap)", () => {
    for (const sample of Object.values(SAMPLES)) {
      const result = validateWireframe(sample);
      if (!result.ok) throw new Error("invalid sample");
      const outline = wireframeOutline(result.spec, 800);
      expect(Array.from(outline).length).toBeLessThanOrEqual(800);
    }
  });
});
