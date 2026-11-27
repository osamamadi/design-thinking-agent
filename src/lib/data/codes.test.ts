import { describe, expect, it } from "vitest";
import {
  CODE_DIGITS,
  generateJoinCode,
  isValidCode,
  JOIN_CODE_LENGTH,
  normalizeCode,
  parseCode,
} from "./codes";

/** "1234" written with the digits starting at `zero` (U+0660 Arabic-Indic, U+06F0 Persian). */
const localDigits = (ascii: string, zero: number) =>
  Array.from(ascii, (d) => String.fromCodePoint(zero + Number(d))).join("");

describe("codes", () => {
  it("generates digits only, of the requested length, leading zeros allowed", () => {
    expect(JOIN_CODE_LENGTH).toBe(6);
    for (let i = 0; i < 200; i++) {
      expect(generateJoinCode()).toMatch(/^[0-9]{6}$/);
    }
    expect(generateJoinCode(() => 0)).toBe("000000");
    expect(generateJoinCode((max: number) => max - 1)).toBe("999999");
  });

  it("never contains a letter: not for any random value, and the alphabet is the ten digits", () => {
    expect(CODE_DIGITS).toBe("0123456789");
    const asked: number[] = [];
    // Every value the generator can be given, in every position, must come out as a digit.
    for (let value = 0; value < CODE_DIGITS.length; value++) {
      const code = generateJoinCode((max) => {
        asked.push(max);
        return value;
      });
      expect(code).toBe(String(value).repeat(JOIN_CODE_LENGTH));
      expect(code).not.toMatch(/[^0-9]/);
    }
    // The generator only ever asks for a digit index (0-9), never a wider alphabet.
    expect(new Set(asked)).toEqual(new Set([10]));
    for (let i = 0; i < 5000; i++) expect(generateJoinCode()).not.toMatch(/[A-Za-z]/);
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
    expect(parseCode("12-34", 4)).toBe("1234");
    expect(parseCode("ABCDE", 4)).toBeNull(); // an old 5-character team code
    expect(parseCode("../1", 4)).toBeNull();
    expect(parseCode("1.23", 4)).toBeNull();
    expect(parseCode(1234, 4)).toBeNull();
  });
});
