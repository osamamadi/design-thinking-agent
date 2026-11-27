// "Generate" on the admin's room-password reset: made in the browser, never sent anywhere but the
// reset request itself.

/** No look-alikes (0/O, 1/l/I), so it can be read aloud or copied from the projector. */
export const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const GENERATED_LENGTH = 8;

type RandomFill = (bytes: Uint8Array) => Uint8Array;
const cryptoFill: RandomFill = (bytes) => crypto.getRandomValues(bytes);

/**
 * A random password of `length` characters from PASSWORD_ALPHABET, from crypto.getRandomValues.
 * Rejection sampling keeps every character equally likely (no modulo bias).
 */
export function generatePassword(length = GENERATED_LENGTH, fill: RandomFill = cryptoFill): string {
  const n = PASSWORD_ALPHABET.length;
  const limit = 256 - (256 % n); // bytes >= limit would favour the first characters
  let out = "";
  while (out.length < length) {
    for (const b of fill(new Uint8Array(length * 2))) {
      if (b < limit) out += PASSWORD_ALPHABET[b % n];
      if (out.length === length) break;
    }
  }
  return out;
}
