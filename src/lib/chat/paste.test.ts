import { describe, expect, it } from "vitest";
import { isMostlyPasted } from "./paste";

const QUOTE = "״אני מגיעה לספרייה רק אחרי העבודה ואין מקום״ אמרה סטודנטית בראיון";

describe("isMostlyPasted", () => {
  it("is true when 60% or more of the message was pasted", () => {
    expect(isMostlyPasted(QUOTE, true, QUOTE.length)).toBe(true);
    expect(isMostlyPasted(QUOTE, true, Math.ceil(QUOTE.length * 0.6))).toBe(true);
    expect(isMostlyPasted(QUOTE, true, Math.floor(QUOTE.length * 0.3))).toBe(false);
  });

  it("is false for a typed message, true when the text itself looks pasted", () => {
    expect(isMostlyPasted("אנחנו חושבים שזה קורה בערב", false, 0)).toBe(false);
    expect(isMostlyPasted("1. ראיונות\n2. תצפיות\n3. פרסונה", false, 0)).toBe(true);
    expect(isMostlyPasted("", true, 10)).toBe(false);
  });
});
