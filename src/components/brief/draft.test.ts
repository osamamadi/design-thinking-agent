import { describe, expect, it } from "vitest";
import type { BriefContent } from "@/lib/types";
import {
  EMPTY_CONTENT,
  briefLength,
  changedKeys,
  isDirty,
  isEmptyContent,
  mergeIncoming,
  qualifiesContent,
  takeKey,
} from "./draft";

const c = (patch: Partial<BriefContent>): BriefContent => ({ ...EMPTY_CONTENT, ...patch });

describe("briefLength", () => {
  it("counts code points of trimmed fields, like the server", () => {
    expect(briefLength(c({ customer: "  שלום  ", notes: "😀\r\n" }))).toBe(5);
  });
  it("is 0 for whitespace only", () => {
    expect(briefLength(c({ findings: " \n\t " }))).toBe(0);
    expect(isEmptyContent(c({ findings: " \n " }))).toBe(true);
  });
});

describe("dirty and changed keys", () => {
  it("ignores trailing spaces and CRLF", () => {
    expect(isDirty(c({ customer: "a\r\nb " }), c({ customer: "a\nb" }))).toBe(false);
  });
  it("sees the source", () => {
    expect(changedKeys(c({ source: "data" }), c({}))).toEqual(["source"]);
  });
});

describe("mergeIncoming", () => {
  const base = c({ customer: "עירייה", findings: "ציטוט ישן" });

  it("takes the new value where the user did not edit", () => {
    const draft = c({ customer: "עירייה", findings: "ציטוט שלי" });
    const incoming = c({ customer: "עיריית חיפה", findings: "ציטוט אחר", source: "interviews" });
    const r = mergeIncoming(draft, base, incoming);
    expect(r.draft.customer).toBe("עיריית חיפה");
    expect(r.draft.source).toBe("interviews");
    expect(r.draft.findings).toBe("ציטוט שלי");
    expect(r.compare).toEqual(["findings"]);
    // Named on screen: filled in because only the teammate changed them.
    expect(r.auto).toEqual(["customer", "source"]);
  });

  it("keeps an edit the teammate did not touch, without comparing it", () => {
    const draft = c({ ...base, notes: "הערה שלי" });
    const r = mergeIncoming(draft, base, c({ ...base, customer: "עיריית חיפה" }));
    expect(r.compare).toEqual([]);
    expect(r.draft.notes).toBe("הערה שלי");
    expect(r.draft.customer).toBe("עיריית חיפה");
  });

  it("lists nothing when both wrote the same", () => {
    const draft = c({ customer: "עירייה", findings: "אותו דבר" });
    const r = mergeIncoming(draft, base, c({ customer: "עירייה", findings: "אותו דבר " }));
    expect(r.compare).toEqual([]);
  });

  it("compares an edited source", () => {
    const draft = c({ ...base, source: "data" });
    const r = mergeIncoming(draft, base, c({ ...base, source: "observations" }));
    expect(r.compare).toEqual(["source"]);
    expect(takeKey(r.draft, c({ source: "observations" }), "source").source).toBe("observations");
  });
});

describe("qualifiesContent", () => {
  it("needs a real source and a finding", () => {
    expect(qualifiesContent(c({ source: "interviews", findings: "x" }))).toBe(true);
    expect(qualifiesContent(c({ source: "none", findings: "x" }))).toBe(false);
    expect(qualifiesContent(c({ source: "data", findings: "  " }))).toBe(false);
  });
});
