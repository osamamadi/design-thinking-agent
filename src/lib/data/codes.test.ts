import { describe, expect, it } from "vitest";
import {
  generateCode,
  isValidCode,
  JOIN_CODE_LENGTH,
  normalizeCode,
  parseCode,
  sameCode,
  TEAM_CODE_LENGTH,
} from "./codes";

/** "1234" written with the digits starting at `zero` (U+0660 Arabic-Indic, U+06F0 Persian). */
const localDigits = (ascii: string, zero: number) =>
  Array.from(ascii, (d) => String.fromCodePoint(zero + Number(d))).join("");

describe("codes", () => {
  it("generates digits only, of the requested length, leading zeros allowed", () => {
    expect(JOIN_CODE_LENGTH).toBe(6);
    expect(TEAM_CODE_LENGTH).toBe(4);
    for (let i = 0; i < 200; i++) {
      expect(generateCode(JOIN_CODE_LENGTH)).toMatch(/^[0-9]{6}$/);
      expect(generateCode(TEAM_CODE_LENGTH)).toMatch(/^[0-9]{4}$/);
    }
    expect(generateCode(4, () => 0)).toBe("0000");
    expect(generateCode(3, (max) => max - 1)).toBe("999");
  });

  it("normalises what students type: spaces, dashes, Arabic-Indic and Persian digits", () => {
    expect(normalizeCode(" 123-456 ")).toBe("123456");
    expect(normalizeCode("12 34\t56")).toBe("123456");
    expect(normalizeCode(`123${String.fromCodePoint(0x2013)}456`)).toBe("123456"); // en dash
    expect(normalizeCode(localDigits("0479", 0x0660))).toBe("0479");
    expect(normalizeCode(localDigits("2580", 0x06f0))).toBe("2580");
    expect(normalizeCode("٠١٢ ٣٤٥")).toBe("012345"); // literal Arabic-Indic digits
    expect(normalizeCode("ab12")).toBe("ab12"); // letters are kept (and then fail validation)
  });

  it("isValidCode / parseCode: exactly `length` ASCII digits", () => {
    expect(isValidCode("012345", 6)).toBe(true);
    expect(isValidCode("12345", 6)).toBe(false);
    expect(isValidCode("1234567", 6)).toBe(false);
    expect(isValidCode("12a4", 4)).toBe(false);
    expect(isValidCode(localDigits("1234", 0x0660), 4)).toBe(false); // only after normalising
    expect(parseCode(` ${localDigits("1234", 0x0660)} `, 4)).toBe("1234");
    expect(parseCode("12-34", TEAM_CODE_LENGTH)).toBe("1234");
    expect(parseCode("ABCDE", TEAM_CODE_LENGTH)).toBeNull(); // an old 5-character team code
    expect(parseCode("../1", TEAM_CODE_LENGTH)).toBeNull();
    expect(parseCode("1.23", TEAM_CODE_LENGTH)).toBeNull();
    expect(parseCode(1234, TEAM_CODE_LENGTH)).toBeNull();
  });

  it("sameCode compares exactly, whatever the lengths", () => {
    expect(sameCode("0042", "0042")).toBe(true);
    expect(sameCode("0042", "0043")).toBe(false);
    expect(sameCode("0042", "00420")).toBe(false);
    expect(sameCode("", "0042")).toBe(false);
  });
});
