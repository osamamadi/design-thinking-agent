import { describe, expect, it } from "vitest";
import {
  CODE_ALPHABET,
  generateCode,
  isValidCode,
  JOIN_CODE_LENGTH,
  normalizeCode,
  parseCode,
  TEAM_CODE_LENGTH,
} from "./codes";

describe("codes", () => {
  it("the alphabet has no ambiguous characters", () => {
    for (const char of "0O1IL") expect(CODE_ALPHABET).not.toContain(char);
    expect(new Set(CODE_ALPHABET).size).toBe(CODE_ALPHABET.length);
    expect(CODE_ALPHABET).toHaveLength(31);
  });

  it("generates codes of the requested length from the alphabet", () => {
    for (let i = 0; i < 200; i++) {
      expect(isValidCode(generateCode(JOIN_CODE_LENGTH), JOIN_CODE_LENGTH)).toBe(true);
      expect(isValidCode(generateCode(TEAM_CODE_LENGTH), TEAM_CODE_LENGTH)).toBe(true);
    }
  });

  it("uses the injected random source", () => {
    expect(generateCode(5, () => 0)).toBe("AAAAA");
    expect(generateCode(3, (max) => max - 1)).toBe("999");
  });

  it("normalises what students type: case, spaces and dashes", () => {
    expect(normalizeCode(" ab3-x9k ")).toBe("AB3X9K");
    expect(normalizeCode("ab 3x\t9k")).toBe("AB3X9K");
    expect(normalizeCode("AB3–X9K")).toBe("AB3X9K"); // en dash
  });

  it("parseCode rejects wrong lengths, ambiguous characters and non-strings", () => {
    expect(parseCode("ab3-x9k", JOIN_CODE_LENGTH)).toBe("AB3X9K");
    expect(parseCode("AB3X9", JOIN_CODE_LENGTH)).toBeNull();
    expect(parseCode("AB0X9K", JOIN_CODE_LENGTH)).toBeNull(); // zero is not in the alphabet
    expect(parseCode("abcde", TEAM_CODE_LENGTH)).toBe("ABCDE");
    expect(parseCode("../ab", TEAM_CODE_LENGTH)).toBeNull();
    expect(parseCode(12345, TEAM_CODE_LENGTH)).toBeNull();
  });
});
