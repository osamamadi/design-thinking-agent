// Room password hashing and validation (docs/rooms-contract.md v2 "Hashing").
import * as crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hashPassword,
  MAX_PASSWORD_CHARS,
  MIN_PASSWORD_CHARS,
  normalizePassword,
  validatePassword,
  verifyPassword,
} from "./password";

vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:crypto")>();
  return { ...actual, timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});

const cp = (point: number) => String.fromCodePoint(point);

afterEach(() => vi.restoreAllMocks());

describe("validatePassword / normalizePassword", () => {
  it("4..64 characters after trim; 3 and 65 are refused", () => {
    expect(MIN_PASSWORD_CHARS).toBe(4);
    expect(MAX_PASSWORD_CHARS).toBe(64);
    expect(validatePassword("abc")).toBeNull();
    expect(validatePassword("abcd")).toBe("abcd");
    expect(validatePassword("x".repeat(64))).toBe("x".repeat(64));
    expect(validatePassword("x".repeat(65))).toBeNull();
    expect(validatePassword("  abc  ")).toBeNull(); // 3 after trim
    expect(validatePassword("  ab cd  ")).toBe("ab cd"); // inner spaces are kept
    expect(validatePassword("")).toBeNull();
    expect(validatePassword(1234)).toBeNull();
    expect(validatePassword(null)).toBeNull();
    expect(validatePassword("x".repeat(5000))).toBeNull();
  });

  it("Hebrew, digits and emoji count as characters (code points)", () => {
    expect(validatePassword("שלום")).toBe("שלום");
    expect(validatePassword("של1")).toBeNull();
    const emoji = cp(0x1f600); // two UTF-16 units, one character
    expect(validatePassword(emoji.repeat(4))).toBe(emoji.repeat(4));
    expect(validatePassword(emoji.repeat(3))).toBeNull();
    expect(validatePassword(emoji.repeat(64))).toBe(emoji.repeat(64));
    expect(validatePassword(emoji.repeat(65))).toBeNull();
  });

  it("NFC: composed and decomposed forms are the same password", () => {
    const composed = `caf${cp(0xe9)}`;
    const decomposed = `cafe${cp(0x301)}`;
    expect(composed).not.toBe(decomposed);
    expect(normalizePassword(decomposed)).toBe(composed);
    expect(validatePassword(` ${decomposed} `)).toBe(composed);
  });
});

describe("hashPassword / verifyPassword (scrypt)", () => {
  it("round trip; the stored string carries the parameters; never the plaintext", async () => {
    const stored = await hashPassword("Lions-42");
    const parts = stored.split("$");
    expect(parts.slice(0, 4)).toEqual(["scrypt", "16384", "8", "1"]);
    expect(Buffer.from(parts[4], "base64")).toHaveLength(16);
    expect(Buffer.from(parts[5], "base64")).toHaveLength(32);
    expect(stored).not.toContain("Lions-42");
    expect(await verifyPassword("Lions-42", stored)).toBe(true);
    expect(await verifyPassword("  Lions-42 ", stored)).toBe(true); // trimmed like the input
  });

  it("a different salt every time: the same password never gives the same hash", async () => {
    const [a, b] = await Promise.all([hashPassword("same-one"), hashPassword("same-one")]);
    expect(a).not.toBe(b);
    expect(a.split("$")[4]).not.toBe(b.split("$")[4]);
    expect(await verifyPassword("same-one", b)).toBe(true);
  });

  it("wrong password (also: other case, NFC-equal is right)", async () => {
    const stored = await hashPassword(`caf${cp(0xe9)}!`);
    expect(await verifyPassword("CAFÉ!", stored)).toBe(false);
    expect(await verifyPassword("cafe!", stored)).toBe(false);
    expect(await verifyPassword(`cafe${cp(0x301)}!`, stored)).toBe(true);
  });

  it("a malformed stored value is false and is logged without the value", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const good = await hashPassword("abcd");
    const [, , , , salt, key] = good.split("$");
    const bad = [
      "",
      "plain-text",
      `bcrypt$16384$8$1$${salt}$${key}`,
      `scrypt$16384$8$1$${salt}`,
      `scrypt$1000$8$1$${salt}$${key}`, // N not a power of two
      `scrypt$16384$0$1$${salt}$${key}`,
      `scrypt$16384$8$1$${salt}$not*base64`,
      `scrypt$16384$8$1$${Buffer.from("short").toString("base64")}$${key}`,
      `scrypt$16384$8$1$${salt}$${Buffer.from("tiny").toString("base64")}`,
    ];
    for (const stored of bad) expect(await verifyPassword("abcd", stored)).toBe(false);
    expect(log).toHaveBeenCalled();
    for (const call of log.mock.calls) {
      const text = call.map(String).join(" ");
      expect(text).not.toContain(salt);
      expect(text).not.toContain("abcd");
    }
  });

  it("compares with timingSafeEqual on equal-length buffers (right and wrong alike)", async () => {
    const safe = vi.mocked(crypto.timingSafeEqual);
    const stored = await hashPassword("constant");
    safe.mockClear();
    expect(await verifyPassword("constant", stored)).toBe(true);
    expect(await verifyPassword("constanT", stored)).toBe(false);
    expect(safe).toHaveBeenCalledTimes(2);
    for (const [a, b] of safe.mock.calls) {
      expect((a as Buffer).length).toBe(32);
      expect((b as Buffer).length).toBe(32);
    }
  });
});
