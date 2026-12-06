import { describe, expect, it } from "vitest";
import { briefLength as serverLength, prepareBriefContent } from "@/lib/brief/content";
import type { BriefContent } from "@/lib/types";
import {
  EMPTY_CONTENT,
  briefLength,
  changedKeys,
  isDirty,
  isEmptyContent,
  mergeIncoming,
  qualifiesContent,
  saveInputOf,
  takeKey,
} from "./draft";

const c = (patch: Partial<BriefContent>): BriefContent => ({ ...EMPTY_CONTENT, ...patch });

describe("briefLength", () => {
  it("counts code points of trimmed fields, like the server", () => {
    expect(briefLength(c({ customer: "  שלום  ", notes: "😀\r\n" }))).toBe(5);
  });
  it("counts exactly what the server stores (one shared function)", () => {
    const cp = (n: number) => String.fromCodePoint(n);
    const cases = [
      c({ customer: `emoji ${cp(0x1f469)}${cp(0x200d)}${cp(0x1f4bb)} family` }),
      c({ findings: `e${cp(0x301)} combining, ${cp(0x5e9)}${cp(0x5c1)} niqqud` }),
      c({ problems: `${cp(0x661)}${cp(0x662)}${cp(0x663)} Arabic digits` }),
      c({ notes: "call 050-1234567 or dana@x.io", customer: "  padded  \r\n" }),
      c({ unknowns: `${cp(0x200b)}${cp(0x200f)}`, stakeholders: "x" }),
    ];
    for (const content of cases) {
      const server = prepareBriefContent(content);
      expect(server.ok).toBe(true);
      if (server.ok) expect(briefLength(content)).toBe(serverLength(server.content));
    }
  });
  it("counts the placeholder, not the removed phone number", () => {
    const length = briefLength(c({ notes: "050-1234567" }));
    expect(length).toBe(Array.from("[פרט קשר הוסר]").length);
  });
  it("treats invisible-only fields as empty", () => {
    const invisible = [0x200b, 0x200e, 0x200f, 0x2060, 0xfeff, 0x3164, 0x2800, 0xad]
      .map((n) => String.fromCodePoint(n))
      .join("");
    expect(isEmptyContent(c({ findings: ` ${invisible} ` }))).toBe(true);
    expect(briefLength(c({ findings: invisible }))).toBe(0);
    expect(qualifiesContent(c({ source: "interviews", findings: invisible }))).toBe(false);
    expect(prepareBriefContent(c({ findings: invisible }))).toEqual({ ok: false, code: "empty" });
  });
  it("counts exactly what the server stores (one shared function)", () => {
    const cp = (n: number) => String.fromCodePoint(n);
    const cases = [
      c({ customer: `emoji ${cp(0x1f469)}${cp(0x200d)}${cp(0x1f4bb)} family` }),
      c({ findings: `e${cp(0x301)} combining, ${cp(0x5e9)}${cp(0x5c1)} niqqud` }),
      c({ problems: `${cp(0x661)}${cp(0x662)}${cp(0x663)} Arabic digits` }),
      c({ notes: "call 050-1234567 or dana@x.io", customer: "  padded  \r\n" }),
      c({ unknowns: `${cp(0x200b)}${cp(0x200f)}`, stakeholders: "x" }),
    ];
    for (const content of cases) {
      const server = prepareBriefContent(content);
      expect(server.ok).toBe(true);
      if (server.ok) expect(briefLength(content)).toBe(serverLength(server.content));
    }
  });
  it("counts the placeholder, not the removed phone number", () => {
    const length = briefLength(c({ notes: "050-1234567" }));
    expect(length).toBe(Array.from("[פרט קשר הוסר]").length);
  });
  it("treats invisible-only fields as empty", () => {
    const invisible = [0x200b, 0x200e, 0x200f, 0x2060, 0xfeff, 0x3164, 0x2800, 0xad]
      .map((n) => String.fromCodePoint(n))
      .join("");
    expect(isEmptyContent(c({ findings: ` ${invisible} ` }))).toBe(true);
    expect(briefLength(c({ findings: invisible }))).toBe(0);
    expect(qualifiesContent(c({ source: "interviews", findings: invisible }))).toBe(false);
    expect(prepareBriefContent(c({ findings: invisible }))).toEqual({ ok: false, code: "empty" });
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

  it("never drops an unresolved comparison when a later version did not touch it", () => {
    // First conflict: v2 changed findings, the user kept their own text (not yet resolved).
    const v2 = c({ customer: "עירייה", findings: "ציטוט של נור" });
    const draft = c({ customer: "עירייה", findings: "ציטוט שלי" });
    const first = mergeIncoming(draft, base, v2);
    expect(first.compare).toEqual(["findings"]);
    // v3 changes only the customer. Without `pending` the comparison would vanish.
    const v3 = c({ customer: "עיריית חיפה", findings: "ציטוט של נור" });
    const second = mergeIncoming(first.draft, v2, v3, first.compare);
    expect(second.compare).toEqual(["findings"]);
    expect(second.draft.findings).toBe("ציטוט שלי");
    expect(second.draft.customer).toBe("עיריית חיפה");
    // A later version that also changes the field keeps it open, and new ones are added.
    const v4 = c({ customer: "עיריית חיפה", findings: "עוד ציטוט", notes: "חדש" });
    const draft4 = { ...second.draft, notes: "שלי" };
    const third = mergeIncoming(draft4, v3, v4, second.compare);
    expect(third.compare).toEqual(["findings", "notes"]);
  });

  it("closes a pending comparison once the newest text equals the draft", () => {
    const draft = c({ customer: "עירייה", findings: "ציטוט שלי" });
    const v2 = c({ customer: "עירייה", findings: "ציטוט שלי" });
    expect(mergeIncoming(draft, base, v2, ["findings"]).compare).toEqual([]);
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

describe("saveInputOf", () => {
  const state = {
    saving: false,
    compare: [] as ("findings" | "notes")[],
    draft: c({ findings: " ציטוט \r\n" }),
    base: null,
    pasted: 0,
  };

  it("refuses to save while any comparison is unresolved", () => {
    expect(saveInputOf({ ...state, compare: ["findings"] })).toBeNull();
    expect(saveInputOf({ ...state, saving: true })).toBeNull();
  });

  it("sends the cleaned content and the pasted count, capped at the length", () => {
    expect(saveInputOf({ ...state, pasted: 99 })).toEqual({
      content: c({ findings: "ציטוט" }),
      baseVersionId: null,
      pasted: true,
      pastedLength: 5,
    });
    expect(saveInputOf(state)?.pasted).toBe(false);
  });
});
