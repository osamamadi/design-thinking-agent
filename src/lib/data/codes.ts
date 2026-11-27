// Workshop join codes (6 digits): digits only, typed by hand in class or opened from a
// /join/<code> link (docs/rooms-contract.md). Server only (node:crypto). Uniqueness is
// guaranteed by the workshop repository (joinCodes/{code} create-if-absent), not here.
// Rooms have no code any more: they are locked with a password (password.ts).
import { randomInt } from "node:crypto";
import { JOIN_CODE_LENGTH } from "./code-format";

export const CODE_DIGITS = "0123456789";
/** Attempts to find a free join code before giving up (10^6 codes). */
export const MAX_CODE_ATTEMPTS = 10;

/** `(max) => integer in [0, max)`; injectable for tests. */
export type RandomInt = (max: number) => number;

const defaultRandom: RandomInt = (max) => randomInt(max);

/** A random 6-digit workshop join code; leading zeros allowed. */
export function generateJoinCode(random: RandomInt = defaultRandom): string {
  let code = "";
  for (let i = 0; i < JOIN_CODE_LENGTH; i++) code += CODE_DIGITS[random(CODE_DIGITS.length)];
  return code;
}

export { isValidCode, JOIN_CODE_LENGTH, normalizeCode, parseCode } from "./code-format";
