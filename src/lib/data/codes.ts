// Workshop join codes (6 digits) and room codes (4 digits): digits only, typed by hand in class
// or scanned from a QR (docs/rooms-contract.md). Server only (node:crypto). Uniqueness is
// guaranteed by the repositories (joinCodes/{code} create-if-absent for workshops; a check
// against the workshop's other rooms inside the create transaction for rooms), not here.
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

export const CODE_DIGITS = "0123456789";
/** Attempts to find a free code before giving up (10^6 join codes / 10^4 room codes per workshop). */
export const MAX_CODE_ATTEMPTS = 10;

/** `(max) => integer in [0, max)`; injectable for tests. */
export type RandomInt = (max: number) => number;

const defaultRandom: RandomInt = (max) => randomInt(max);

/** `length` random digits; leading zeros allowed. */
export function generateCode(length: number, random: RandomInt = defaultRandom): string {
  let code = "";
  for (let i = 0; i < length; i++) code += CODE_DIGITS[random(CODE_DIGITS.length)];
  return code;
}

export {
  isValidCode,
  JOIN_CODE_LENGTH,
  normalizeCode,
  parseCode,
  TEAM_CODE_LENGTH,
} from "./code-format";

/**
 * Constant-time comparison of two normalised codes (hashing first gives equal-length buffers,
 * so neither the length nor the first differing digit shows in the timing).
 */
export function sameCode(a: string, b: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();
  return timingSafeEqual(digest(a), digest(b));
}
