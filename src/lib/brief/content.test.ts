import { describe, expect, it } from "vitest";
import { BRIEF_MAX_CHARS } from "@/lib/types";
import { CONTACT_PLACEHOLDER } from "./contacts";
import {
  briefLength,
  briefQualifies,
  filledFields,
  parseBriefSaveBody,
  prepareBriefContent,
} from "./content";
import { emptyContent } from "./test-fixtures";

const body = (over: Record<string, unknown> = {}) => ({
  projectId: "p1",
  baseVersionId: null,
  content: emptyContent({ customer: "ספרייה" }),
  pasted: false,
  pastedLength: 0,
  ...over,
});

describe("parseBriefSaveBody (shape)", () => {
  it("accepts the contract shape", () => {
    expect(parseBriefSaveBody(body({ baseVersionId: "v1", pastedLength: 3.7 }))).toEqual({
      projectId: "p1",
      input: {
        content: emptyContent({ customer: "ספרייה" }),
        baseVersionId: "v1",
        pasted: false,
        pastedLength: 3,
      },
    });
  });

  it.each([
    ["unknown top-level key", body({ extra: 1 })],
    ["unknown content key", body({ content: { ...emptyContent(), savedByName: "x" } })],
    ["missing field", body({ content: { source: "none", customer: "a" } })],
    ["non-string field", body({ content: emptyContent({ notes: 5 as unknown as string }) })],
    ["bad source", body({ content: { ...emptyContent(), source: "guess" } })],
    ["bad project id", body({ projectId: "../x" })],
    ["bad base id", body({ baseVersionId: "a/b" })],
    ["pasted not boolean", body({ pasted: "yes" })],
    ["pastedLength missing", body({ pastedLength: undefined })],
    ["array", []],
    ["null", null],
  ])("refuses %s", (_name, value) => {
    expect(parseBriefSaveBody(value)).toBeNull();
  });
});

describe("prepareBriefContent (trim, contacts, empty, too long)", () => {
  it("trims the outside of each field, keeps inner line breaks and turns CRLF into LF", () => {
    const result = prepareBriefContent(emptyContent({ customer: "  שורה א\r\nשורה ב\r\n  " }));
    expect(result).toMatchObject({ ok: true, content: { customer: "שורה א\nשורה ב" } });
  });

  it("removes contacts in every field and counts them", () => {
    const result = prepareBriefContent(
      emptyContent({ customer: "a@b.com", notes: "050-1234567 או 03-1234567" }),
    );
    expect(result).toEqual({
      ok: true,
      content: emptyContent({
        customer: CONTACT_PLACEHOLDER,
        notes: `${CONTACT_PLACEHOLDER} או ${CONTACT_PLACEHOLDER}`,
      }),
      removed: { emails: 1, phones: 2 },
    });
  });

  it("empty when every text field is blank (a source alone is not a brief)", () => {
    expect(prepareBriefContent(emptyContent({ source: "interviews", notes: " \n " }))).toEqual({
      ok: false,
      code: "empty",
    });
  });

  it("too long counts code points of the six fields after cleaning", () => {
    const half = "א".repeat(BRIEF_MAX_CHARS / 2);
    expect(prepareBriefContent(emptyContent({ customer: half, notes: half })).ok).toBe(true);
    expect(prepareBriefContent(emptyContent({ customer: half, notes: `${half}ב` }))).toEqual({
      ok: false,
      code: "too_long",
    });
    // An emoji is one code point (two UTF-16 units).
    expect(briefLength(emptyContent({ customer: "😀😀" }))).toBe(2);
    // Outer spaces do not count.
    expect(
      prepareBriefContent(emptyContent({ customer: `  ${half}  `, notes: `${half}  ` })).ok,
    ).toBe(true);
  });
});

describe("briefQualifies / filledFields", () => {
  it("qualifies only with a real source AND a quote or finding", () => {
    expect(briefQualifies(emptyContent({ source: "interviews", findings: "אמרו ש..." }))).toBe(
      true,
    );
    expect(briefQualifies(emptyContent({ source: "data", findings: "  " }))).toBe(false);
    expect(briefQualifies(emptyContent({ source: "none", findings: "אמרו ש..." }))).toBe(false);
    expect(filledFields(emptyContent({ customer: "a", findings: "b", notes: " " }))).toBe(2);
  });
});
