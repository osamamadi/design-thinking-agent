// The wireframe rules as neutral JSON Schema, for the Phase 10 `render_wireframe` tool definition.
// Written out by hand on purpose: json-schema.test.ts checks it against the validator's FIELDS,
// so a change to one without the other fails the tests.
// `id` is optional (model input has none) and `version` is optional (the validator fills in 1).
// Rules JSON Schema cannot say (unique ids, one nav bar, 30 components in total, activeIndex
// inside items) are enforced by validateWireframe only.

const str = (maxLength: number) => ({ type: "string", minLength: 1, maxLength }) as const;
const id = { type: "string", pattern: "^[A-Za-z0-9_-]{1,40}$" } as const;

function component(type: string, properties: Record<string, unknown>, required: string[]) {
  return {
    type: "object",
    additionalProperties: false,
    properties: { id, type: { type: "string", enum: [type] }, ...properties },
    required: ["type", ...required],
  };
}

const header = component("header", { text: str(60) }, ["text"]);
const text = component("text", { text: str(280) }, ["text"]);
const input = component(
  "input",
  {
    label: str(40),
    inputType: { type: "string", enum: ["text", "multiline", "search", "select", "checkbox"] },
    placeholder: str(60),
  },
  ["label", "inputType"],
);
const button = component(
  "button",
  { label: str(30), variant: { type: "string", enum: ["primary", "secondary"] } },
  ["label", "variant"],
);
const list = component(
  "list",
  { items: { type: "array", minItems: 1, maxItems: 6, items: str(80) }, title: str(60) },
  ["items"],
);
const card = component("card", { title: str(60), text: str(200), buttonLabel: str(30) }, ["title"]);
const image = component("image", { caption: str(60) }, ["caption"]);
const navBar = component(
  "nav_bar",
  {
    items: { type: "array", minItems: 2, maxItems: 5, items: str(20) },
    activeIndex: { type: "integer", minimum: 0, maximum: 4 },
  },
  ["items"],
);
const rowChild = { anyOf: [header, text, input, button, list, card, image] };
const row = component(
  "row",
  { children: { type: "array", minItems: 2, maxItems: 3, items: rowChild } },
  ["children"],
);

export const WIREFRAME_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    version: { type: "integer", enum: [1] },
    title: str(60),
    components: {
      type: "array",
      minItems: 1,
      maxItems: 20,
      items: { anyOf: [header, text, input, button, list, card, image, navBar, row] },
    },
  },
  required: ["title", "components"],
} as const;
