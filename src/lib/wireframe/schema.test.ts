import { describe, expect, it } from "vitest";
import { cleanText, codePointLength } from "./clean";
import { SAMPLES, SAMPLE_IDS } from "./samples";
import { INVALID_SAMPLES } from "./samples.invalid";
import { validateWireframe } from "./schema";

describe("validateWireframe: valid samples", () => {
  it.each(SAMPLE_IDS)("accepts the %s sample", (id) => {
    const result = validateWireframe(SAMPLES[id]);
    expect(result.ok ? [] : result.errors).toEqual([]);
  });

  it("assigns stable ids c1, c2 ... in document order, including row children", () => {
    const result = validateWireframe(SAMPLES.form);
    if (!result.ok) throw new Error("expected ok");
    const ids = result.spec.components.flatMap((c) =>
      c.type === "row" ? [c.id, ...c.children.map((k) => k.id)] : [c.id],
    );
    expect(ids).toEqual(["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9"]);
    expect(validateWireframe(SAMPLES.form)).toEqual(result);
  });

  it("keeps valid existing ids and skips them when assigning new ones", () => {
    const result = validateWireframe({
      title: "x",
      components: [
        { type: "header", text: "a" },
        { id: "c1", type: "text", text: "b" },
        { id: "hero", type: "text", text: "c" },
      ],
    });
    if (!result.ok) throw new Error("expected ok");
    expect(result.spec.components.map((c) => c.id)).toEqual(["c2", "c1", "hero"]);
  });

  it("round-trips: a validated spec validates to itself", () => {
    for (const id of SAMPLE_IDS) {
      const first = validateWireframe(SAMPLES[id]);
      if (!first.ok) throw new Error(id);
      expect(validateWireframe(first.spec)).toEqual(first);
    }
  });

  it("the worst case sits exactly at the limits", () => {
    const result = validateWireframe(SAMPLES.worst);
    if (!result.ok) throw new Error("expected ok");
    const { components } = result.spec;
    expect(components).toHaveLength(20);
    const total = components.reduce(
      (n, c) => n + 1 + (c.type === "row" ? c.children.length : 0),
      0,
    );
    expect(total).toBe(30);
    expect(codePointLength(result.spec.title)).toBe(60);
  });

  it("trims strings, removes control and bidi override characters, drops empty optionals", () => {
    const result = validateWireframe({
      version: 1,
      title: "  \u202Eכותרת\u0007  ",
      components: [
        { type: "input", label: "שם\nמלא\u2066", inputType: "text", placeholder: "   " },
      ],
    });
    if (!result.ok) throw new Error("expected ok");
    expect(result.spec.title).toBe("כותרת");
    expect(result.spec.components[0]).toEqual({
      id: "c1",
      type: "input",
      label: "שם מלא",
      inputType: "text",
    });
  });

  it("keeps markup as literal text (it is never interpreted)", () => {
    const result = validateWireframe({
      title: "<img src=x onerror=alert(1)>",
      components: [{ type: "text", text: "<script>alert(1)</script>" }],
    });
    if (!result.ok) throw new Error("expected ok");
    expect(result.spec.title).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("validateWireframe: invalid input", () => {
  it.each(INVALID_SAMPLES)("refuses $name ($code)", ({ input, code, path }) => {
    const result = validateWireframe(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.map((e) => e.code)).toContain(code);
    if (path !== undefined) expect(result.errors.find((e) => e.code === code)?.path).toBe(path);
  });

  it("never throws on hostile input", () => {
    const cyclic: Record<string, unknown> = { title: "x" };
    cyclic.components = [cyclic];
    const getter = {
      title: "x",
      get components() {
        throw new Error("boom");
      },
    };
    const proxy = new Proxy(
      {},
      {
        ownKeys() {
          throw new Error("boom");
        },
      },
    );
    class Spec {
      title = "x";
      components = [{ type: "header", text: "x" }];
    }
    const deep: Record<string, unknown> = {};
    let cur = deep;
    for (let i = 0; i < 10_000; i++) cur = cur.a = {} as Record<string, unknown>;
    const inputs: unknown[] = [
      undefined,
      0,
      NaN,
      Symbol("x"),
      () => 1,
      new Date(),
      cyclic,
      getter,
      proxy,
      new Spec(),
      deep,
      { title: "x", components: new Array(1e7) },
      Object.create(null),
    ];
    for (const input of inputs) {
      expect(() => validateWireframe(input)).not.toThrow();
      expect(validateWireframe(input).ok).toBe(false);
    }
  });

  it("does not run getters inside components", () => {
    let called = false;
    const input = {
      title: "x",
      components: [
        {
          type: "header",
          get text() {
            called = true;
            return "x";
          },
        },
      ],
    };
    expect(validateWireframe(input).ok).toBe(false);
    expect(called).toBe(false);
  });

  it("does not pollute prototypes", () => {
    validateWireframe(JSON.parse('{"__proto__":{"polluted":1},"title":"x","components":[]}'));
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("cleanText / codePointLength", () => {
  it("counts code points, not UTF-16 units", () => {
    expect(codePointLength("😀א")).toBe(2);
  });
  it("turns line breaks into spaces", () => {
    expect(cleanText("a\r\nb\tc")).toBe("a b c");
  });
});
