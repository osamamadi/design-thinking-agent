// Join codes (workshops) and team codes: short, unambiguous, typed by hand in class.
// Server only (node:crypto). Uniqueness is guaranteed by the repositories (create-if-absent on
// joinCodes/{code} and teamCodes/{code}), not here.
import { randomInt } from "node:crypto";

/** No 0 O 1 I L (easy to confuse when read from a projector). */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const JOIN_CODE_LENGTH = 6;
export const TEAM_CODE_LENGTH = 5;
/** Attempts to find a free code before giving up (31^5 codes, ~30 teams: practically never). */
export const MAX_CODE_ATTEMPTS = 10;

/** `(max) => integer in [0, max)`; injectable for tests. */
export type RandomInt = (max: number) => number;

const defaultRandom: RandomInt = (max) => randomInt(max);

export function generateCode(length: number, random: RandomInt = defaultRandom): string {
  let code = "";
  for (let i = 0; i < length; i++) code += CODE_ALPHABET[random(CODE_ALPHABET.length)];
  return code;
}

/** What the student typed -> the stored form: upper-case, no spaces or dashes. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s\-‐-―−]/g, "");
}

/** A normalised code of exactly `length` characters from the alphabet. */
export function isValidCode(code: string, length: number): boolean {
  if (code.length !== length) return false;
  for (const char of code) if (!CODE_ALPHABET.includes(char)) return false;
  return true;
}

/** Normalises and validates in one step; null when it can never be a valid code. */
export function parseCode(input: unknown, length: number): string | null {
  if (typeof input !== "string") return null;
  const code = normalizeCode(input);
  return isValidCode(code, length) ? code : null;
}
