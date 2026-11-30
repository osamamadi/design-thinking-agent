import { describe, expect, it } from "vitest";
import { cleanText, codePointLength, flattenLines, isBlank } from "./clean";
import { jsonStringLength, measure } from "./read";
import { SAMPLES } from "./samples";
import { validateWireframe } from "./schema";
import { LIMITS } from "./types";

// Built from code points so no invisible character hides in this file's source.
const ch = (...cps: number[]) => String.fromCodePoint(...cps);
const ZWSP = ch(0x200b);
const ZWNJ = ch(0x200c);
const ZWJ = ch(0x200d);
const LRM = ch(0x200e);
const RLM = ch(0x200f);
const ALM = ch(0x061c);
const SHY = ch(0x00ad);
const BOM = ch(0xfeff);
const HANGUL_FILLER = ch(0x3164);
const BRAILLE_BLANK = ch(0x2800);
const TAG_A = ch(0xe0061);
const HIGH = "\ud83d"; // a lone high surrogate
const LOW = "\ude00"; // a lone low surrogate

describe("cleanText: invisible-only text is empty", () => {
  it.each([
    ["zero-width space", ZWSP + ZWSP],
    ["bidi marks", LRM + RLM + ALM],
    ["soft hyphen", SHY],
    ["BOM and word joiner", BOM + ch(0x2060)],
    ["Hangul filler", HANGUL_FILLER + " " + ch(0x115f)],
    ["braille blank", BRAILLE_BLANK],
    ["tag characters", TAG_A + ch(0xe007f)],
    ["ZWJ and ZWNJ", ZWJ + ZWNJ],
    ["variation selector", ch(0xfe0f)],
    ["lone surrogates", HIGH + " " + LOW],
    ["a mix with spaces and line breaks", ` ${ZWSP}\n${RLM}\t${SHY} `],
  ])("%s", (_name, value) => {
    expect(isBlank(value)).toBe(true);
    expect(cleanText(value)).toBe("");
  });

  it("refuses such a text in a required field", () => {
    const r = validateWireframe({
      title: ZWSP + RLM,
      components: [{ type: "header", text: SHY + HANGUL_FILLER }],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual(
      expect.arrayContaining([
        { path: "title", code: "empty" },
        { path: "components[0].text", code: "empty" },
      ]),
    );
  });
});

describe("cleanText: real text is kept as it is", () => {
  it.each([
    ["Hebrew with a mark", `שלום ${RLM}עולם`],
    ["Persian ZWNJ inside a word", `می${ZWNJ}خواهم`],
    ["Arabic", "مرحبا بالعالم"],
    ["emoji ZWJ family", ch(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467)],
    ["emoji with a skin tone and VS16", ch(0x1f44d, 0x1f3fd) + ch(0x2764, 0xfe0f)],
    [
      "subdivision flag (tag sequence)",
      ch(0x1f3f4, 0xe0067, 0xe0062, 0xe0065, 0xe006e, 0xe0067, 0xe007f),
    ],
    ["a word next to a zero-width space", `a${ZWSP}b`],
  ])("%s", (_name, value) => {
    expect(isBlank(value)).toBe(false);
    expect(cleanText(value)).toBe(value);
  });

  it("strips lone surrogates but keeps valid pairs", () => {
    expect(cleanText(`a${HIGH}b${LOW}c😀`)).toBe("abc😀");
  });
});

describe("flattenLines", () => {
  it("turns each line break into one space, keeping the length", () => {
    const raw = "a\r\nb\nc\td";
    const flat = flattenLines(raw);
    expect(flat).toBe("a  b c d");
    expect(flat.length).toBe(raw.length);
  });
  it("matches what cleanText counts", () => {
    const raw = " שורה\nשנייה ";
    expect(codePointLength(cleanText(flattenLines(raw)))).toBe(codePointLength(cleanText(raw)));
  });
});

describe("measure: serialised size", () => {
  it.each([
    ["plain", "hello"],
    ["quotes and backslashes", '"\\"\\'],
    ["controls", "\n\t\r\b\f\u0001\u001f"],
    ["lone surrogates", `${HIGH}x${LOW}`],
    ["emoji and Hebrew", "😀 שלום"],
  ])("string: %s", (_name, value) => {
    expect(jsonStringLength(value)).toBe(JSON.stringify(value).length);
  });

  it("equals JSON.stringify length for every sample", () => {
    for (const sample of Object.values(SAMPLES)) {
      expect(measure(sample, Infinity)).toBe(JSON.stringify(sample).length);
    }
    const mixed = { a: [1, -0.5, true, false, null, [], {}], 'k"ey': { x: "y\n" }, e: [] };
    expect(measure(mixed, Infinity)).toBe(JSON.stringify(mixed).length);
  });

  it("refuses input whose escaped size passes the cap though its raw length does not", () => {
    const quotes = '"'.repeat(40_000); // 40,002 raw, 80,002 serialised
    expect(quotes.length).toBeLessThan(LIMITS.maxInputChars);
    const r = validateWireframe({ title: "x", components: [{ type: "header", text: quotes }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toEqual({ path: "", code: "too_large" });
  });
});
