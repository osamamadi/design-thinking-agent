// Wireframe validator (docs/wireframe-contract.md). Pure, no library, never throws.
// Accepts model output (no ids) and saved specs (with ids); returns a clean spec or errors.

import { cleanText, codePointLength } from "./clean";
import { ACCESSOR, measure, readArray, readObject } from "./read";
import {
  COMPONENT_TYPES,
  FIELDS,
  LIMITS,
  type ComponentType,
  type FieldRule,
  type WireframeComponent,
  type WireframeError,
  type WireframeErrorCode,
  type WireframeResult,
  type WireframeSpec,
} from "./types";

export { WIREFRAME_JSON_SCHEMA } from "./json-schema";

const ROOT_KEYS = new Set(["version", "title", "components"]);

interface Node {
  path: string;
  out: Record<string, unknown>;
  rawId?: string;
  children?: Node[];
}

class Errors {
  list: WireframeError[] = [];
  add(path: string, code: WireframeErrorCode) {
    if (this.list.length < LIMITS.maxErrors) this.list.push({ path, code });
  }
}

const isType = (v: unknown): v is ComponentType =>
  typeof v === "string" && (COMPONENT_TYPES as readonly string[]).includes(v);

/** A cleaned string within `max`, or undefined after recording why not. */
function readString(
  v: unknown,
  path: string,
  max: number,
  required: boolean,
  e: Errors,
): string | undefined {
  if (typeof v !== "string") {
    e.add(path, "wrong_type");
    return undefined;
  }
  const s = cleanText(v);
  if (!s) {
    if (required) e.add(path, "empty");
    return undefined;
  }
  if (codePointLength(s) > max) {
    e.add(path, "too_long");
    return undefined;
  }
  return s;
}

function readField(name: string, rule: FieldRule, v: unknown, node: Node, e: Errors) {
  const path = `${node.path}.${name}`;
  if (v === undefined) {
    if (rule.required) e.add(path, "required");
    return;
  }
  switch (rule.kind) {
    case "string": {
      const s = readString(v, path, rule.max ?? 0, rule.required, e);
      if (s !== undefined) node.out[name] = s;
      return;
    }
    case "enum": {
      if (typeof v !== "string") e.add(path, "wrong_type");
      else if (!rule.values?.includes(v)) e.add(path, "bad_value");
      else node.out[name] = v;
      return;
    }
    case "items": {
      const arr = readArray(v);
      if (!arr) return e.add(path, "wrong_type");
      if (arr.length < (rule.minItems ?? 0)) return e.add(path, "too_few");
      if (arr.length > (rule.maxItems ?? 0)) return e.add(path, "too_many");
      const items = arr.map((item, i) => readString(item, `${path}[${i}]`, rule.max ?? 0, true, e));
      if (items.every((s) => s !== undefined)) node.out[name] = items;
      return;
    }
    case "index": {
      if (typeof v !== "number" || !Number.isInteger(v)) return e.add(path, "wrong_type");
      node.out[name] = v; // range checked once the items are known
      return;
    }
    case "children": {
      const arr = readArray(v);
      if (!arr) return e.add(path, "wrong_type");
      if (arr.length < (rule.minItems ?? 0)) return e.add(path, "too_few");
      if (arr.length > (rule.maxItems ?? 0)) return e.add(path, "too_many");
      node.children = [];
      arr.forEach((child, i) => {
        const c = readComponent(child, `${path}[${i}]`, true, e);
        if (c) node.children?.push(c);
      });
      return;
    }
  }
}

function readComponent(value: unknown, path: string, inRow: boolean, e: Errors): Node | null {
  const obj = readObject(value);
  if (!obj) {
    e.add(path, "not_object");
    return null;
  }
  const type = obj.get("type");
  if (type === undefined) {
    e.add(`${path}.type`, "required");
    return null;
  }
  if (!isType(type)) {
    e.add(`${path}.type`, "unknown_type");
    return null;
  }
  if (inRow && type === "row") {
    e.add(path, "nested_row");
    return null;
  }
  if (inRow && type === "nav_bar") {
    e.add(path, "nav_bar_in_row");
    return null;
  }
  const rules = FIELDS[type];
  const node: Node = { path, out: { type } };

  for (const key of obj.keys()) {
    if (key !== "type" && key !== "id" && !Object.hasOwn(rules, key)) {
      e.add(`${path}.${key}`, "unknown_field");
    }
  }
  const id = obj.get("id");
  if (id !== undefined) {
    if (typeof id === "string" && LIMITS.idPattern.test(id)) node.rawId = id;
    else e.add(`${path}.id`, "bad_id");
  }
  for (const [name, rule] of Object.entries(rules)) {
    const v = obj.get(name);
    readField(name, rule, v === ACCESSOR ? Symbol() : v, node, e);
  }
  const active = node.out.activeIndex;
  const items = node.out.items;
  if (typeof active === "number" && Array.isArray(items)) {
    if (active < 0 || active >= items.length) e.add(`${path}.activeIndex`, "active_index");
  }
  return node;
}

/** Keeps valid unique ids, refuses duplicates, gives the rest c1, c2, ... in document order. */
function assignIds(nodes: Node[], e: Errors) {
  const flat = nodes.flatMap((n) => [n, ...(n.children ?? [])]);
  const used = new Set<string>();
  for (const n of flat) {
    if (n.rawId === undefined) continue;
    if (used.has(n.rawId)) e.add(`${n.path}.id`, "duplicate_id");
    used.add(n.rawId);
  }
  let next = 1;
  for (const n of flat) {
    if (n.rawId !== undefined) continue;
    while (used.has(`c${next}`)) next++;
    n.rawId = `c${next}`;
    used.add(n.rawId);
  }
}

function build(n: Node): WireframeComponent {
  const { type, ...fields } = n.out;
  const out: Record<string, unknown> = { id: n.rawId, type, ...fields };
  if (n.children) out.children = n.children.map(build);
  return out as unknown as WireframeComponent;
}

function validate(input: unknown, e: Errors): WireframeSpec | null {
  if (measure(input, LIMITS.maxInputChars) > LIMITS.maxInputChars) {
    e.add("", "too_large");
    return null;
  }
  const root = readObject(input);
  if (!root) {
    e.add("", "not_object");
    return null;
  }
  for (const key of root.keys()) if (!ROOT_KEYS.has(key)) e.add(key, "unknown_field");

  const version = root.get("version");
  if (version !== undefined && version !== 1) e.add("version", "bad_version");

  const titleRaw = root.get("title");
  let title: string | undefined;
  if (titleRaw === undefined) e.add("title", "required");
  else title = readString(titleRaw, "title", LIMITS.title, true, e);

  const list = readArray(root.get("components"));
  if (!list) {
    e.add("components", root.has("components") ? "wrong_type" : "required");
    return null;
  }
  if (list.length < LIMITS.minTopLevel) e.add("components", "too_few");
  if (list.length > LIMITS.maxTopLevel) e.add("components", "too_many");
  if (list.length > LIMITS.maxTopLevel || list.length < LIMITS.minTopLevel) return null;

  const nodes: Node[] = [];
  list.forEach((c, i) => {
    const n = readComponent(c, `components[${i}]`, false, e);
    if (n) nodes.push(n);
  });
  const total = nodes.reduce((sum, n) => sum + 1 + (n.children?.length ?? 0), 0);
  if (total > LIMITS.maxTotal) e.add("components", "too_many");
  nodes
    .filter((n) => n.out.type === "nav_bar")
    .slice(1)
    .forEach((n) => e.add(n.path, "second_nav_bar"));
  assignIds(nodes, e);

  if (e.list.length > 0 || title === undefined) return null;
  return { version: 1, title, components: nodes.map(build) };
}

/** Validates and cleans a wireframe spec. Never throws. */
export function validateWireframe(input: unknown): WireframeResult {
  const e = new Errors();
  try {
    const spec = validate(input, e);
    if (spec) return { ok: true, spec };
  } catch {
    // A hostile input (a throwing Proxy, for example). Refuse it like any other bad input.
    if (e.list.length === 0) e.add("", "not_object");
  }
  if (e.list.length === 0) e.add("", "not_object");
  return { ok: false, errors: e.list };
}
