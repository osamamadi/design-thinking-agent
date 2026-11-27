// Room password FORMAT only (pure, no node:crypto): safe for client code and the request-body
// parsers (docs/rooms-contract.md "Room password"). Hashing is in password.ts (server).
//
// Rules: after trim() and Unicode NFC normalisation, 4..64 characters (code points), any script,
// digits, symbols and emoji allowed, case-sensitive.

export const MIN_PASSWORD_CHARS = 4;
export const MAX_PASSWORD_CHARS = 64;
/** Raw input longer than this (UTF-16 units) is refused before normalising (never valid anyway). */
const MAX_PASSWORD_INPUT_UNITS = 1024;

/** What the student typed -> the form that is hashed: trimmed, NFC. */
export function normalizePassword(value: string): string {
  return value.trim().normalize("NFC");
}

/** The normalised password when it is 4..64 characters, else null (`invalid_password`). */
export function validatePassword(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_PASSWORD_INPUT_UNITS) return null;
  const password = normalizePassword(value);
  const length = Array.from(password).length;
  return length >= MIN_PASSWORD_CHARS && length <= MAX_PASSWORD_CHARS ? password : null;
}
