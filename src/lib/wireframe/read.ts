// Safe reading of untrusted input: own data properties only, no getters, no prototype keys,
// no toJSON calls. Pure.

/** Marks a property that exists but is an accessor (getter/setter): never invoked, always refused. */
export const ACCESSOR: unique symbol = Symbol("accessor");

/**
 * The own enumerable string-keyed data properties of a plain object, in a Map (so keys such as
 * `__proto__` or `constructor` are just strings). Returns null for anything that is not a plain
 * object (arrays, class instances, null, primitives). Symbol keys are reported by name.
 */
export function readObject(value: unknown): Map<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const out = new Map<string, unknown>();
  for (const key of Reflect.ownKeys(value)) {
    const name = typeof key === "symbol" ? `@@${key.description ?? "symbol"}` : key;
    const desc = Object.getOwnPropertyDescriptor(value, key);
    if (!desc) continue;
    out.set(name, "value" in desc ? (desc.value as unknown) : ACCESSOR);
  }
  return out;
}

/** A real array whose length is read without invoking anything. */
export function readArray(value: unknown): unknown[] | null {
  if (!Array.isArray(value)) return null;
  const desc = Object.getOwnPropertyDescriptor(value, "length");
  const length = desc && "value" in desc ? (desc.value as number) : 0;
  const out: unknown[] = [];
  for (let i = 0; i < length; i++) {
    const item = Object.getOwnPropertyDescriptor(value, i);
    out.push(item && "value" in item ? (item.value as unknown) : ACCESSOR);
  }
  return out;
}

const MAX_DEPTH = 8;
const MAX_ARRAY = 200;

/**
 * Length of `JSON.stringify(value)` for a string: quotes, two-character escapes (\" \\ \n ...),
 * six-character escapes (other controls, lone surrogates). Infinity once past `budget`.
 */
export function jsonStringLength(value: string, budget = Infinity): number {
  if (value.length + 2 > budget) return Infinity; // escaping only ever adds
  let size = 2;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c === 0x22 || c === 0x5c || c === 0x08 || c === 0x09 || c === 0x0a) size += 2;
    else if (c === 0x0c || c === 0x0d) size += 2;
    else if (c < 0x20) size += 6;
    else if (c >= 0xd800 && c <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        size += 2;
        i++;
      } else size += 6;
    } else if (c >= 0xdc00 && c <= 0xdfff) size += 6;
    else size += 1;
    if (size > budget) return Infinity;
  }
  return size;
}

/**
 * Serialised size of the input: for plain JSON data exactly `JSON.stringify(value).length`, or
 * Infinity when it is past `budget`, too deep, too wide or cyclic. Walks own data properties
 * only, so it cannot run code the input carries.
 */
export function measure(value: unknown, budget: number, depth = 0): number {
  if (depth > MAX_DEPTH) return Infinity;
  if (typeof value === "string") return jsonStringLength(value, budget);
  if (typeof value === "number") return Number.isFinite(value) ? String(value).length : 4;
  if (typeof value === "boolean") return value ? 4 : 5;
  if (value === null) return 4;
  if (Array.isArray(value)) {
    const desc = Object.getOwnPropertyDescriptor(value, "length");
    const length = desc && "value" in desc ? (desc.value as number) : 0;
    if (length > MAX_ARRAY) return Infinity;
    let size = length > 0 ? 1 : 2; // brackets, plus one comma between each pair of items
    for (const item of readArray(value) ?? []) {
      size += measure(item, budget - size, depth + 1) + 1;
      if (size > budget) return Infinity;
    }
    return size;
  }
  const obj = readObject(value);
  if (!obj) return 8; // undefined, functions, class instances: refused later as wrong types
  let size = obj.size > 0 ? 1 : 2; // braces, plus one comma between each pair of entries
  for (const [key, item] of obj) {
    size += jsonStringLength(key) + 2 + measure(item, budget - size, depth + 1);
    if (size > budget) return Infinity;
  }
  return size;
}
