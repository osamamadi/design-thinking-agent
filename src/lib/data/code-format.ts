// Code FORMAT only (pure, no node:crypto): safe for client code and the request-body parsers.
// What a student types -> the stored digits. Generation and comparison are in codes.ts (server).

export const JOIN_CODE_LENGTH = 6;
/** The lock of a room (`team.teamCode`). */
export const TEAM_CODE_LENGTH = 4;

/** Arabic-Indic (U+0660..) and Extended Arabic-Indic / Persian (U+06F0..) zeros. */
const DIGIT_ZEROS = [0x0660, 0x06f0];
/** ASCII hyphen, Unicode hyphens / dashes (U+2010..U+2015) and the minus sign (U+2212). */
const isDash = (point: number) =>
  point === 0x2d || (point >= 0x2010 && point <= 0x2015) || point === 0x2212;

/**
 * What the student typed -> the stored form: trimmed, no spaces or dashes, Arabic-Indic and
 * Persian digits converted to ASCII digits. Anything else is kept (and fails validation).
 */
export function normalizeCode(input: string): string {
  let out = "";
  for (const char of input.trim()) {
    const point = char.codePointAt(0) ?? 0;
    if (char.trim() === "" || isDash(point)) continue;
    const zero = DIGIT_ZEROS.find((z) => point >= z && point <= z + 9);
    out += zero === undefined ? char : String(point - zero);
  }
  return out;
}

/** Exactly `length` ASCII digits. */
export function isValidCode(code: string, length: number): boolean {
  return code.length === length && /^[0-9]+$/.test(code);
}

/** Normalises and validates in one step; null when it can never be a valid code. */
export function parseCode(input: unknown, length: number): string | null {
  if (typeof input !== "string") return null;
  const code = normalizeCode(input);
  return isValidCode(code, length) ? code : null;
}
