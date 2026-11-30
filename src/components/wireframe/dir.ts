import { textDir } from "@/components/ui/bidi";

const LETTER = /\p{L}/u;

/**
 * Direction for spec text and editor fields. Like textDir, but text with no letters at all
 * (empty, digits, punctuation) stays RTL instead of falling back to dir="auto", which browsers
 * resolve to LTR and which would flip an empty Hebrew field.
 */
export function specDir(text: string): "rtl" | "ltr" | "auto" {
  if (!LETTER.test(text)) return "rtl";
  return textDir(text);
}
