import { describe, expect, it } from "vitest";
import { passwordProblem } from "@/components/flow/routes";
import { GENERATED_LENGTH, PASSWORD_ALPHABET, generatePassword } from "./generate-password";

describe("generatePassword", () => {
  it("makes 8 characters from the alphabet, valid for the server's rule", () => {
    for (let i = 0; i < 50; i++) {
      const p = generatePassword();
      expect(p).toHaveLength(GENERATED_LENGTH);
      expect([...p].every((c) => PASSWORD_ALPHABET.includes(c))).toBe(true);
      expect(passwordProblem(p)).toBeNull();
    }
  });

  it("has no look-alike characters", () => {
    expect(PASSWORD_ALPHABET).not.toMatch(/[0O1lI]/);
  });

  it("skips biased bytes instead of folding them (rejection sampling)", () => {
    // 255 is above the last full multiple of the alphabet size: it must be skipped.
    const fill = (b: Uint8Array) => b.map((_, i) => (i % 2 === 0 ? 255 : 0));
    expect(generatePassword(4, fill)).toBe("aaaa");
  });

  it("differs between calls", () => {
    const seen = new Set(Array.from({ length: 20 }, () => generatePassword()));
    expect(seen.size).toBeGreaterThan(18);
  });
});
