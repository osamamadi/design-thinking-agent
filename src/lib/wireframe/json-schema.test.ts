import { describe, expect, it } from "vitest";
import { WIREFRAME_JSON_SCHEMA, validateWireframe } from "./schema";
import { COMPONENT_TYPES, FIELDS, LIMITS, type ComponentType } from "./types";

interface ObjectSchema {
  type: string;
  additionalProperties: boolean;
  properties: Record<string, Record<string, unknown>>;
  required: string[];
}

const variants = WIREFRAME_JSON_SCHEMA.properties.components.items
  .anyOf as unknown as ObjectSchema[];
const typeOf = (s: ObjectSchema) => (s.properties.type.enum as string[])[0] as ComponentType;
const byType = new Map(variants.map((s) => [typeOf(s), s]));

/** Every object schema in the tree. */
function objects(node: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) node.forEach((n) => objects(n, out));
  else if (node && typeof node === "object") {
    const rec = node as Record<string, unknown>;
    if (rec.type === "object") out.push(rec);
    Object.values(rec).forEach((v) => objects(v, out));
  }
  return out;
}

describe("WIREFRAME_JSON_SCHEMA stays in step with the validator", () => {
  it("lists exactly the validator's component types", () => {
    expect([...byType.keys()].sort()).toEqual([...COMPONENT_TYPES].sort());
  });

  it("sets additionalProperties: false on every object", () => {
    for (const o of objects(WIREFRAME_JSON_SCHEMA)) expect(o.additionalProperties).toBe(false);
  });

  it.each(COMPONENT_TYPES)("%s: same fields, required fields and limits", (type) => {
    const schema = byType.get(type);
    if (!schema) throw new Error(type);
    const rules = FIELDS[type];
    const names = Object.keys(schema.properties).filter((k) => k !== "id" && k !== "type");
    expect(names.sort()).toEqual(Object.keys(rules).sort());
    const required = schema.required.filter((k) => k !== "type");
    expect(required.sort()).toEqual(
      Object.entries(rules)
        .filter(([, r]) => r.required)
        .map(([k]) => k)
        .sort(),
    );
    for (const [name, rule] of Object.entries(rules)) {
      const prop = schema.properties[name];
      if (rule.kind === "string")
        expect(prop).toMatchObject({ type: "string", maxLength: rule.max });
      if (rule.kind === "enum") expect(prop.enum).toEqual([...(rule.values ?? [])]);
      if (rule.kind === "items") {
        expect(prop).toMatchObject({ minItems: rule.minItems, maxItems: rule.maxItems });
        expect(prop.items).toMatchObject({ maxLength: rule.max });
      }
      if (rule.kind === "children") {
        expect(prop).toMatchObject({ minItems: rule.minItems, maxItems: rule.maxItems });
        const kids = (prop.items as { anyOf: ObjectSchema[] }).anyOf.map(typeOf).sort();
        expect(kids).toEqual(COMPONENT_TYPES.filter((t) => t !== "row" && t !== "nav_bar").sort());
      }
    }
  });

  it("the root matches the validator's limits", () => {
    const { properties, required } = WIREFRAME_JSON_SCHEMA;
    expect(properties.title.maxLength).toBe(LIMITS.title);
    expect(properties.components.minItems).toBe(LIMITS.minTopLevel);
    expect(properties.components.maxItems).toBe(LIMITS.maxTopLevel);
    expect([...required].sort()).toEqual(["components", "title"]);
  });

  it("the validator refuses a field the schema does not list", () => {
    for (const type of COMPONENT_TYPES) {
      const result = validateWireframe({ title: "x", components: [{ type, notInSchema: 1 }] });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.map((e) => e.code)).toContain("unknown_field");
    }
  });
});
