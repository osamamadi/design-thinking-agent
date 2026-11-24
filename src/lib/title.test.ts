import { describe, expect, it } from "vitest";
import { makeTitle, TITLE_MAX_CHARS } from "./title";

describe("makeTitle", () => {
  it("returns short text unchanged (trimmed, single line)", () => {
    expect(makeTitle("  שלום   עולם \n")).toBe("שלום עולם");
  });

  it("returns an empty string for empty or whitespace-only input", () => {
    expect(makeTitle("")).toBe("");
    expect(makeTitle(" \n\t ")).toBe("");
  });

  it("cuts long Hebrew text at a word boundary and adds an ellipsis", () => {
    const text = "אנחנו רוצים לעזור לסטודנטים למצוא דירה קרובה לקמפוס במחיר סביר";
    const title = makeTitle(text);
    expect(title.endsWith("…")).toBe(true);
    expect(Array.from(title).length).toBeLessThanOrEqual(TITLE_MAX_CHARS + 1);
    const words = title.slice(0, -1).split(" ");
    for (const word of words) expect(text.split(" ")).toContain(word);
  });

  it("hard-cuts a single very long word", () => {
    const title = makeTitle("א".repeat(100));
    expect(title).toBe("א".repeat(TITLE_MAX_CHARS) + "…");
  });

  it("keeps an exact 40-character text whole", () => {
    const text = "a".repeat(40);
    expect(makeTitle(text)).toBe(text);
  });

  it("does not split surrogate pairs (emoji) and strips bidi control characters", () => {
    const title = makeTitle("‫" + "🙂".repeat(45));
    expect(title).toBe("🙂".repeat(TITLE_MAX_CHARS) + "…");
  });

  it("handles mixed Hebrew/English and trailing punctuation", () => {
    const title = makeTitle("שלב ה-Empathy: ראיונות עם משתמשים, תצפיות, ומה עוד אפשר לעשות?");
    expect(title.endsWith("…")).toBe(true);
    expect(title).not.toMatch(/[,:]…$/);
  });
});
