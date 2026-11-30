// String cleaning for spec text. Pure.

/** Line breaks and tabs become one space, so a label never breaks the sketch layout. */
const WHITESPACE_CONTROLS = /[\t\n\v\f\r\u0085\u2028\u2029]+/g;
/** C0/C1 control characters. */
const CONTROLS = /[\u0000-\u001F\u007F-\u009F]/g;
/** Bidi embeddings, overrides and isolates (LRE RLE PDF LRO RLO, LRI RLI FSI PDI). */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;

/** Removes control and bidi override characters, then trims. */
export function cleanText(value: string): string {
  return value
    .replace(WHITESPACE_CONTROLS, " ")
    .replace(CONTROLS, "")
    .replace(BIDI_CONTROLS, "")
    .trim();
}

/** Length in Unicode code points (what the limits count), not UTF-16 units. */
export function codePointLength(value: string): number {
  return Array.from(value).length;
}
