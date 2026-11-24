import { isValidElement, type ReactNode } from "react";

const RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/g;
const LTR = /[A-Za-zÀ-ɏЀ-ӿ]/g;

/**
 * Paragraph direction for user/model text. Unlike dir="auto" (first strong character wins),
 * a Hebrew sentence that starts with an English term ("Onboarding לסטודנטים...") stays RTL:
 * any meaningful share of Hebrew/Arabic letters makes it RTL. Pure English stays LTR.
 */
export function textDir(text: string): "rtl" | "ltr" | "auto" {
  const rtl = text.match(RTL)?.length ?? 0;
  const ltr = text.match(LTR)?.length ?? 0;
  if (rtl === 0 && ltr === 0) return "auto";
  return rtl > 0 && rtl * 2 >= ltr ? "rtl" : rtl === 0 ? "ltr" : "auto";
}

/** Plain text of a React node tree (for direction detection of markdown blocks). */
export function nodeText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}
