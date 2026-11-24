// Conversation title = first ~40 characters of the first student message (no LLM call).

export const TITLE_MAX_CHARS = 40;
const ELLIPSIS = "…";
// Invisible bidi/format characters that would make a title render oddly in a list.
const FORMAT_CHARS = /[​-‏‪-‮⁦-⁩﻿]/g;

/**
 * Builds a short, single-line title. Collapses whitespace, cuts at a word boundary when one
 * is reasonably close, and never splits a surrogate pair (counts code points, not UTF-16 units).
 * Returns "" for empty input; the UI shows its own placeholder in that case.
 */
export function makeTitle(text: string, maxChars: number = TITLE_MAX_CHARS): string {
  const clean = text.replace(FORMAT_CHARS, "").replace(/\s+/g, " ").trim();
  const chars = Array.from(clean);
  if (chars.length <= maxChars) return clean;

  const head = chars.slice(0, maxChars).join("");
  const nextChar = chars[maxChars];
  let cut = head;
  if (nextChar !== " ") {
    const lastSpace = head.lastIndexOf(" ");
    // Only back off to the previous word if that keeps at least half of the budget.
    if (lastSpace >= Math.floor(head.length / 2)) cut = head.slice(0, lastSpace);
  }
  return cut.replace(/[\s.,;:!?\-–—]+$/u, "") + ELLIPSIS;
}
