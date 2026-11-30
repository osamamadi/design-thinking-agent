// Invalid inputs for the validator tests and the dev page's "not valid" state.
// Each names the error code the validator must report (and, when it matters, where).

import { fill } from "./samples";
import type { WireframeErrorCode } from "./types";

export interface InvalidSample {
  name: string;
  input: unknown;
  code: WireframeErrorCode;
  path?: string;
}

const ok = (components: unknown[], extra: Record<string, unknown> = {}) => ({
  title: "מסך",
  components,
  ...extra,
});
const header = { type: "header", text: "כותרת" };
const button = { type: "button", label: "שליחה", variant: "primary" };
const nav = { type: "nav_bar", items: ["בית", "פרופיל"] };

export const INVALID_SAMPLES: InvalidSample[] = [
  { name: "null", input: null, code: "not_object" },
  { name: "array root", input: [header], code: "not_object" },
  { name: "string root", input: "<div>", code: "not_object" },
  { name: "missing title", input: { components: [header] }, code: "required", path: "title" },
  { name: "empty title", input: ok([header], { title: "  \n " }), code: "empty", path: "title" },
  { name: "title too long", input: ok([header], { title: fill("א", 61) }), code: "too_long" },
  { name: "wrong version", input: ok([header], { version: 2 }), code: "bad_version" },
  { name: "unknown root field", input: ok([header], { css: "x" }), code: "unknown_field" },
  { name: "no components", input: ok([]), code: "too_few", path: "components" },
  { name: "21 components", input: ok(Array(21).fill(header)), code: "too_many" },
  { name: "components not array", input: ok([], { components: {} }), code: "wrong_type" },
  { name: "unknown type", input: ok([{ type: "html", text: "<b>x</b>" }]), code: "unknown_type" },
  { name: "missing type", input: ok([{ text: "x" }]), code: "required" },
  {
    name: "unknown field (colour)",
    input: ok([{ ...header, color: "red" }]),
    code: "unknown_field",
    path: "components[0].color",
  },
  {
    name: "url field",
    input: ok([{ type: "image", caption: "x", src: "http://a" }]),
    code: "unknown_field",
  },
  { name: "text not string", input: ok([{ type: "text", text: 5 }]), code: "wrong_type" },
  { name: "empty label", input: ok([{ ...button, label: "   " }]), code: "empty" },
  { name: "label too long", input: ok([{ ...button, label: fill("ב", 31) }]), code: "too_long" },
  { name: "bad variant", input: ok([{ ...button, variant: "danger" }]), code: "bad_value" },
  {
    name: "bad inputType",
    input: ok([{ type: "input", label: "x", inputType: "password" }]),
    code: "bad_value",
  },
  { name: "list with no items", input: ok([{ type: "list", items: [] }]), code: "too_few" },
  {
    name: "list with 7 items",
    input: ok([{ type: "list", items: Array(7).fill("x") }]),
    code: "too_many",
  },
  { name: "list item empty", input: ok([{ type: "list", items: ["x", ""] }]), code: "empty" },
  {
    name: "list item not string",
    input: ok([{ type: "list", items: ["x", 3] }]),
    code: "wrong_type",
  },
  {
    name: "nav bar with one item",
    input: ok([{ type: "nav_bar", items: ["x"] }]),
    code: "too_few",
  },
  { name: "second nav bar", input: ok([nav, nav]), code: "second_nav_bar", path: "components[1]" },
  {
    name: "activeIndex out of range",
    input: ok([{ ...nav, activeIndex: 2 }]),
    code: "active_index",
  },
  {
    name: "activeIndex not integer",
    input: ok([{ ...nav, activeIndex: 0.5 }]),
    code: "wrong_type",
  },
  {
    name: "nested row",
    input: ok([{ type: "row", children: [header, { type: "row", children: [header, header] }] }]),
    code: "nested_row",
  },
  {
    name: "nav bar in row",
    input: ok([{ type: "row", children: [header, nav] }]),
    code: "nav_bar_in_row",
  },
  { name: "row with one child", input: ok([{ type: "row", children: [header] }]), code: "too_few" },
  {
    name: "row with four children",
    input: ok([{ type: "row", children: [header, header, header, header] }]),
    code: "too_many",
  },
  {
    name: "31 components counting row children",
    input: ok(Array(11).fill({ type: "row", children: [header, header] })),
    code: "too_many",
    path: "components",
  },
  {
    name: "duplicate ids",
    input: ok([
      { ...header, id: "a" },
      { ...header, id: "a" },
    ]),
    code: "duplicate_id",
  },
  { name: "bad id", input: ok([{ ...header, id: "<x>" }]), code: "bad_id" },
  { name: "component not object", input: ok(["header"]), code: "not_object" },
  {
    name: "__proto__ key",
    input: JSON.parse(
      '{"title":"x","components":[{"type":"header","text":"x","__proto__":{"a":1}}]}',
    ),
    code: "unknown_field",
  },
  {
    name: "very large input",
    input: ok([{ type: "text", text: "א".repeat(70_000) }]),
    code: "too_large",
  },
];
