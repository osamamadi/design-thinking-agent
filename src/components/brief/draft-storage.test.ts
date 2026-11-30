import { afterEach, describe, expect, it, vi } from "vitest";
import type { Brief, BriefContent } from "@/lib/types";
import { EMPTY_CONTENT, restoreDraft } from "./draft";
import { clearDraft, draftKey, parseStoredDraft, readDraft, writeDraft } from "./draft-storage";

const c = (patch: Partial<BriefContent>): BriefContent => ({ ...EMPTY_CONTENT, ...patch });
const brief = (id: string, content: BriefContent): Brief => ({
  ...content,
  versionId: id,
  versionNumber: 1,
  savedAt: 0,
  savedByUid: "u",
  savedByName: "דנה",
});

describe("draftKey", () => {
  it("needs both project and user", () => {
    expect(draftKey("p1", "u1")).toBe("dta.briefDraft.p1.u1");
    expect(draftKey("", "u1")).toBeNull();
    expect(draftKey("p1", "")).toBeNull();
  });
});

describe("parseStoredDraft", () => {
  const ok = { draft: c({ notes: "x" }), base: c({}), baseVersionId: null };
  it("reads a valid draft", () => {
    expect(parseStoredDraft(JSON.stringify(ok))).toEqual(ok);
  });
  it("treats corrupt or odd values as no draft", () => {
    expect(parseStoredDraft(null)).toBeNull();
    expect(parseStoredDraft("{not json")).toBeNull();
    expect(parseStoredDraft("42")).toBeNull();
    expect(parseStoredDraft(JSON.stringify({ ...ok, baseVersionId: 3 }))).toBeNull();
    expect(
      parseStoredDraft(JSON.stringify({ ...ok, draft: { ...ok.draft, source: "x" } })),
    ).toBeNull();
    expect(parseStoredDraft(JSON.stringify({ ...ok, base: { notes: 1 } }))).toBeNull();
  });
});

describe("storage access", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("writes, reads and clears", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
    const value = { draft: c({ notes: "x" }), base: c({}), baseVersionId: "v1" };
    writeDraft("k", value);
    expect(readDraft("k")).toEqual(value);
    clearDraft("k");
    expect(readDraft("k")).toBeNull();
  });

  it("survives blocked storage", () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("window", { sessionStorage: { getItem: boom, setItem: boom, removeItem: boom } });
    expect(readDraft("k")).toBeNull();
    expect(() => writeDraft("k", { draft: c({}), base: c({}), baseVersionId: null })).not.toThrow();
    expect(() => clearDraft("k")).not.toThrow();
  });
});

describe("restoreDraft", () => {
  const base = c({ customer: "עירייה", findings: "ישן" });

  it("ignores a draft with no edits, or one that equals what is saved now", () => {
    expect(restoreDraft({ draft: base, base, baseVersionId: "v1" }, brief("v1", base))).toBeNull();
    const draft = c({ ...base, notes: "x" });
    expect(restoreDraft({ draft, base, baseVersionId: "v1" }, brief("v2", draft))).toBeNull();
  });

  it("restores as is when the brief did not move", () => {
    const draft = c({ ...base, notes: "שלי" });
    const r = restoreDraft({ draft, base, baseVersionId: "v1" }, brief("v1", base));
    expect(r).toEqual({ draft, compare: [], auto: [], moved: false });
  });

  it("merges when the brief moved on", () => {
    const draft = c({ ...base, findings: "שלי" });
    const now = c({ ...base, customer: "עיריית חיפה", findings: "של נור" });
    const r = restoreDraft({ draft, base, baseVersionId: "v1" }, brief("v2", now));
    expect(r?.moved).toBe(true);
    expect(r?.draft.customer).toBe("עיריית חיפה");
    expect(r?.draft.findings).toBe("שלי");
    expect(r?.compare).toEqual(["findings"]);
    expect(r?.auto).toEqual(["customer"]);
  });

  it("restores a first draft (no brief yet)", () => {
    const draft = c({ customer: "ספרייה" });
    const r = restoreDraft({ draft, base: c({}), baseVersionId: null }, null);
    expect(r?.moved).toBe(false);
  });
});
