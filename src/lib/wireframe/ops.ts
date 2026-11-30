// Edit operations on a valid spec (docs/wireframe-contract.md). Pure: the input spec is never
// mutated. Every result passes validateWireframe; an invalid edit returns errors instead.
// Components cannot be added or removed.

import { cleanText, codePointLength } from "./clean";
import { validateWireframe } from "./schema";
import {
  FIELDS,
  LIMITS,
  type TextField,
  type WireframeComponent,
  type WireframeErrorCode,
  type WireframeSpec,
} from "./types";

/** Which text an edit changes. List and nav bar items are addressed by index. */
export type TextTarget =
  | { kind: "title" }
  | { kind: "field"; id: string; field: TextField }
  | { kind: "item"; id: string; index: number };

export type OpErrorCode = WireframeErrorCode | "not_found" | "not_editable" | "cannot_move";

export type OpResult =
  { ok: true; spec: WireframeSpec } | { ok: false; errors: { path: string; code: OpErrorCode }[] };

const fail = (code: OpErrorCode, path = ""): OpResult => ({ ok: false, errors: [{ path, code }] });

interface Found {
  component: WireframeComponent;
  /** The array that holds it: the top level or its row's children. */
  siblings: WireframeComponent[];
  index: number;
}

/** Finds a component by id at the top level or inside a row. */
export function findComponent(spec: WireframeSpec, id: string): Found | null {
  const top = spec.components;
  for (let i = 0; i < top.length; i++) {
    const c = top[i];
    if (c.id === id) return { component: c, siblings: top, index: i };
    if (c.type === "row") {
      const j = c.children.findIndex((child) => child.id === id);
      if (j >= 0) return { component: c.children[j], siblings: c.children, index: j };
    }
  }
  return null;
}

function finish(next: WireframeSpec): OpResult {
  const result = validateWireframe(next);
  return result.ok ? result : { ok: false, errors: result.errors };
}

/** The current text at a target, or undefined when the target does not exist or is empty. */
export function getText(spec: WireframeSpec, target: TextTarget): string | undefined {
  if (target.kind === "title") return spec.title;
  const found = findComponent(spec, target.id);
  if (!found) return undefined;
  const record = found.component as unknown as Record<string, unknown>;
  if (target.kind === "item") {
    const items = record.items;
    return Array.isArray(items) ? (items[target.index] as string | undefined) : undefined;
  }
  const value = record[target.field];
  return typeof value === "string" ? value : undefined;
}

/**
 * Checks the cleaned value against its field's limit first, so a huge paste gets that field's
 * "too long" error instead of the whole-spec size error.
 */
function tooLong(value: string, max: number | undefined, path: string): OpResult | null {
  return max !== undefined && codePointLength(value) > max ? fail("too_long", path) : null;
}

/**
 * Changes one text. The value is cleaned like any spec text (trimmed, control characters
 * removed); an empty optional field (placeholder, card text, ...) is removed.
 */
export function setText(spec: WireframeSpec, target: TextTarget, raw: string): OpResult {
  const value = cleanText(raw);
  const next = structuredClone(spec);
  if (target.kind === "title") {
    const long = tooLong(value, LIMITS.title, "title");
    if (long) return long;
    next.title = value;
    return finish(next);
  }
  const found = findComponent(next, target.id);
  if (!found) return fail("not_found");
  const { component } = found;
  const record = component as unknown as Record<string, unknown>;
  const rules = FIELDS[component.type];

  if (target.kind === "item") {
    const items = record.items;
    if (!Object.hasOwn(rules, "items") || !Array.isArray(items)) return fail("not_editable");
    if (!Number.isInteger(target.index) || target.index < 0 || target.index >= items.length) {
      return fail("not_found");
    }
    const long = tooLong(value, rules.items.max, "items");
    if (long) return long;
    items[target.index] = value;
    return finish(next);
  }

  const rule = Object.hasOwn(rules, target.field) ? rules[target.field] : undefined;
  if (!rule || rule.kind !== "string") return fail("not_editable");
  const long = tooLong(value, rule.max, target.field);
  if (long) return long;
  record[target.field] = value;
  return finish(next);
}

/**
 * Moves a component one place earlier (-1) or later (+1): at the top level, or within its row
 * when it is a row child. Rows keep their children; a child never leaves its row.
 * The nav bar is always drawn at the bottom, so it does not move and other moves step over it.
 */
export function moveComponent(spec: WireframeSpec, id: string, direction: -1 | 1): OpResult {
  const next = structuredClone(spec);
  const found = findComponent(next, id);
  if (!found) return fail("not_found");
  const { siblings, index, component } = found;
  if (component.type === "nav_bar") return fail("cannot_move");
  const places = siblings.flatMap((c, i) => (c.type === "nav_bar" ? [] : [i]));
  const to = places[places.indexOf(index) + direction];
  if (to === undefined) return fail("cannot_move");
  [siblings[index], siblings[to]] = [siblings[to], siblings[index]];
  return finish(next);
}

/** Place (1-based) and count among the components that can move, for "moved to 3 of 7". */
export function movablePlace(spec: WireframeSpec, id: string): { place: number; total: number } {
  const found = findComponent(spec, id);
  if (!found) return { place: 0, total: 0 };
  const places = found.siblings.flatMap((c) => (c.type === "nav_bar" ? [] : [c.id]));
  return { place: places.indexOf(id) + 1, total: places.length };
}
