import { describe, expect, it } from "vitest";
import { safeInternalPath } from "./safe-path";

const BACKSLASH = String.fromCharCode(0x5c);

describe("safeInternalPath", () => {
  it("keeps same-origin paths", () => {
    expect(safeInternalPath("/")).toBe("/");
    expect(safeInternalPath("/join")).toBe("/join");
    expect(safeInternalPath("/team?tab=1#x")).toBe("/team?tab=1#x");
  });

  it("falls back to / for anything else", () => {
    const bad: unknown[] = [
      undefined,
      null,
      42,
      "",
      "join",
      "//evil.example",
      `/${BACKSLASH}evil.example`,
      `${BACKSLASH}${BACKSLASH}evil.example`,
      "/a//b",
      "https://evil.example/",
      "javascript:alert(1)",
      " /join",
      `/join${String.fromCharCode(10)}Set-Cookie: x`,
      `/${String.fromCharCode(9)}/evil.example`,
      `/${"a".repeat(3000)}`,
    ];
    for (const value of bad) expect(safeInternalPath(value)).toBe("/");
  });

  it("normalises dot segments without leaving the origin", () => {
    expect(safeInternalPath("/a/../../b")).toBe("/b");
  });
});
