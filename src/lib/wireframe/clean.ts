// String cleaning for spec text. Pure.

/** Line breaks and tabs become one space, so a label never breaks the sketch layout. */
const WHITESPACE_CONTROLS = /[\t\n\v\f\r\u0085\u2028\u2029]+/g;
/** C0/C1 control characters. */
const CONTROLS = /[\u0000-\u001F\u007F-\u009F]/g;
/** Bidi embeddings, overrides and isolates (LRE RLE PDF LRO RLO, LRI RLI FSI PDI). */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;

/** Unpaired UTF-16 surrogates (in `u` mode a valid pair is one code point and never matches). */
const LONE_SURROGATES = /\p{Cs}/gu;
/**
 * Characters that draw nothing on their own: whitespace, format characters (zero-width space,
 * ZWJ/ZWNJ, LRM/RLM/ALM, soft hyphen, BOM, tag characters, ...), default-ignorables (Hangul
 * fillers, variation selectors, ...) and the braille blank. Used only to decide whether a text
 * is empty; inside real text they stay (ZWJ in an emoji sequence, ZWNJ in Arabic or Persian).
 */
const INVISIBLE = /[\s\p{Z}\p{Cc}\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}\u2800]/gu;

/** True when the text has nothing visible in it (only spaces and invisible characters). */
export function isBlank(value: string): boolean {
  return value.replace(INVISIBLE, "").length === 0;
}

/** Turns each line break or tab into one space, keeping the length (for a caret-safe edit). */
export function flattenLines(value: string): string {
  return value.replace(WHITESPACE_CONTROLS, (run) => " ".repeat(run.length));
}

/**
 * Removes control characters, bidi overrides and lone surrogates, turns line breaks into spaces,
 * then trims. A text made only of invisible characters becomes "".
 */
export function cleanText(value: string): string {
  const out = value
    .replace(LONE_SURROGATES, "")
    .replace(WHITESPACE_CONTROLS, " ")
    .replace(CONTROLS, "")
    .replace(BIDI_CONTROLS, "")
    .trim();
  return isBlank(out) ? "" : out;
}

/** Length in Unicode code points (what the limits count), not UTF-16 units. */
export function codePointLength(value: string): number {
  return Array.from(value).length;
}
