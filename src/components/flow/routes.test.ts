import { describe, expect, it } from "vitest";
import { validatePassword } from "@/lib/data/password-format";
import {
  JOIN_CODE_LENGTH,
  MAX_PASSWORD_CHARS,
  MIN_PASSWORD_CHARS,
  normalizeCode,
  passwordProblem,
} from "./routes";
import * as routes from "./routes";

describe("workshop code input", () => {
  it("keeps 6 ASCII digits from what was typed", () => {
    expect(JOIN_CODE_LENGTH).toBe(6);
    expect(normalizeCode(" 12-34 56 7", JOIN_CODE_LENGTH)).toBe("123456");
    expect(normalizeCode("ab1c2", JOIN_CODE_LENGTH)).toBe("12");
    expect(normalizeCode("٠١٢٣٤٥", JOIN_CODE_LENGTH)).toBe("012345");
  });

  it("the room-code helpers are gone", () => {
    expect(Object.keys(routes)).not.toContain("TEAM_CODE_LENGTH");
  });
});

describe("passwordProblem", () => {
  it("uses the server's 4..64 limits", () => {
    expect([MIN_PASSWORD_CHARS, MAX_PASSWORD_CHARS]).toEqual([4, 64]);
    expect(passwordProblem("")).toBe("too_short");
    expect(passwordProblem("abc")).toBe("too_short");
    expect(passwordProblem("abcd")).toBeNull();
    expect(passwordProblem("a".repeat(64))).toBeNull();
    expect(passwordProblem("a".repeat(65))).toBe("too_long");
  });

  it("trims and counts code points (Hebrew letters, emoji)", () => {
    expect(passwordProblem("  abc  ")).toBe("too_short");
    expect(passwordProblem("שלום")).toBeNull();
    const lion = String.fromCodePoint(0x1f981);
    expect(passwordProblem(lion.repeat(3))).toBe("too_short"); // 3 characters, 6 UTF-16 units
    expect(passwordProblem(lion.repeat(64))).toBeNull();
    expect(passwordProblem(lion.repeat(65))).toBe("too_long");
    // "e" + combining acute is ONE character after NFC: 3 characters, not 4.
    expect(passwordProblem(`abe${String.fromCodePoint(0x301)}`)).toBe("too_short");
    expect(passwordProblem(`cafe${String.fromCodePoint(0x301)}`)).toBeNull();
  });

  it("agrees with the server validator", () => {
    const samples = ["", "abc", "abcd", " x y ", "a".repeat(64), "a".repeat(65), "a".repeat(2000)];
    for (const raw of samples) {
      expect(passwordProblem(raw) === null).toBe(validatePassword(raw) !== null);
    }
  });
});
