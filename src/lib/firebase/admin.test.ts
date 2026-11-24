import { describe, expect, it } from "vitest";
import { normalizePrivateKey } from "./admin";

const BACKSLASH_N = String.raw`\n`; // the two characters "\" and "n", as found in env files

describe("normalizePrivateKey", () => {
  it("turns literal backslash-n into real newlines", () => {
    const raw = ["-----BEGIN-----", "abc", "-----END-----", ""].join(BACKSLASH_N);
    expect(normalizePrivateKey(raw)).toBe("-----BEGIN-----\nabc\n-----END-----\n");
  });

  it("strips surrounding quotes", () => {
    expect(normalizePrivateKey(`"a${BACKSLASH_N}b"`)).toBe("a\nb");
  });

  it("keeps a key that already has real newlines", () => {
    expect(normalizePrivateKey("a\nb")).toBe("a\nb");
  });
});
