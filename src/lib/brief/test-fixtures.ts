// Test helpers for the brief (made-up data). Not a test file; never imported by app code.
import type { BriefContent, BriefSaveInput } from "@/lib/types";

export const emptyContent = (over: Partial<BriefContent> = {}): BriefContent => ({
  customer: "",
  stakeholders: "",
  problems: "",
  findings: "",
  unknowns: "",
  notes: "",
  source: "none",
  ...over,
});

/** A brief based on interviews with one finding: it qualifies. */
export const QUALIFYING = emptyContent({
  customer: "ספריית הקמפוס",
  stakeholders: "סטודנטים שעובדים בערב, צוות הספרייה",
  problems: "חדרי הלימוד נסגרים מוקדם",
  findings: "״אני מגיעה רק אחרי שמונה וכבר הכול סגור״",
  unknowns: "כמה סטודנטים לומדים אחרי שמונה",
  source: "interviews",
});

export const saveInput = (
  content: BriefContent,
  baseVersionId: string | null = null,
  over: Partial<BriefSaveInput> = {},
): BriefSaveInput => ({ content, baseVersionId, pasted: false, pastedLength: 0, ...over });
