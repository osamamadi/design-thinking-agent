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
 * Rough serialised size of the input, or Infinity when it is too deep, too wide or cyclic.
 * Walks own data properties only, so it cannot run code the input carries.
 */
export function measure(value: unknown, budget: number, depth = 0): number {
  if (depth > MAX_DEPTH) return Infinity;
  if (typeof value === "string") return value.length + 2;
  if (typeof value === "number" || typeof value === "boolean" || value === null) return 8;
  if (Array.isArray(value)) {
    const desc = Object.getOwnPropertyDescriptor(value, "length");
    const length = desc && "value" in desc ? (desc.value as number) : 0;
    if (length > MAX_ARRAY) return Infinity;
    let size = 2;
    for (const item of readArray(value) ?? []) {
      size += measure(item, budget - size, depth + 1) + 1;
      if (size > budget) return Infinity;
    }
    return size;
  }
  const obj = readObject(value);
  if (!obj) return 8; // undefined, functions, class instances: refused later as wrong types
  let size = 2;
  for (const [key, item] of obj) {
    size += key.length + 3 + measure(item, budget - size, depth + 1);
    if (size > budget) return Infinity;
  }
  return size;
}
