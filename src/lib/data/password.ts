// Room password hashing (server only, docs/rooms-contract.md "Hashing"). node:crypto scrypt,
// async (never scryptSync on a request), a random 16-byte salt per room, N=16384 r=8 p=1, 32-byte
// key. Stored as `scrypt$16384$8$1$<saltBase64>$<hashBase64>` so the parameters can be raised
// later (maxmem stays at Node's default: raise it explicitly together with N).
// Hash and verify run OUTSIDE Firestore transactions. Never log or return a password or a hash.
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";
import { normalizePassword } from "./password-format";

export {
  MAX_PASSWORD_CHARS,
  MIN_PASSWORD_CHARS,
  normalizePassword,
  validatePassword,
} from "./password-format";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>;

export const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;
export const SALT_BYTES = 16;
export const KEY_BYTES = 32;
export const HASH_PREFIX = "scrypt$";

/** Hash / verify behind one interface (tests inject a counting one). */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, stored: string): Promise<boolean>;
}

/** A new stored value for `password` (normalised again here: trim + NFC). */
export async function hashPassword(password: string): Promise<string> {
  const { N, r, p } = SCRYPT_PARAMS;
  const salt = randomBytes(SALT_BYTES);
  const key = await scrypt(normalizePassword(password), salt, KEY_BYTES, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

interface Parsed {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  key: Buffer;
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const positiveInt = (text: string) => (/^[1-9][0-9]{0,7}$/.test(text) ? Number(text) : 0);

function parseStored(stored: string): Parsed | null {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [N, r, p] = parts.slice(1, 4).map(positiveInt);
  const [saltText, keyText] = parts.slice(4);
  if (!N || !r || !p || (N & (N - 1)) !== 0) return null;
  if (!BASE64.test(saltText) || !BASE64.test(keyText)) return null;
  const salt = Buffer.from(saltText, "base64");
  const key = Buffer.from(keyText, "base64");
  if (salt.length < SALT_BYTES || key.length < 16 || key.length > 64) return null;
  return { N, r, p, salt, key };
}

/** The value itself is never logged. */
const logBad = (reason: string) => console.error(`[password] stored hash rejected: ${reason}`);

/**
 * True when `password` matches `stored`. Recomputes with the stored salt and parameters and
 * compares with timingSafeEqual (equal-length buffers). A malformed stored value is false.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = typeof stored === "string" ? parseStored(stored) : null;
  if (!parsed) {
    logBad("malformed");
    return false;
  }
  let actual: Buffer;
  try {
    const { N, r, p } = parsed;
    actual = await scrypt(normalizePassword(password), parsed.salt, parsed.key.length, { N, r, p });
  } catch (error) {
    logBad(error instanceof Error ? error.name : "scrypt failed");
    return false;
  }
  return actual.length === parsed.key.length && timingSafeEqual(actual, parsed.key);
}

export const scryptHasher: PasswordHasher = { hash: hashPassword, verify: verifyPassword };
