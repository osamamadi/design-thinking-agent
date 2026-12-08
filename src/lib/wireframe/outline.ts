// Short descriptions of a valid spec (pure): the component count for research events, and a
// one-line-per-component outline for the companion's prompt (title, types and labels).
import type { WireframeComponent, WireframeSpec } from "./types";

/** Top-level components plus every row child. */
export function countComponents(spec: WireframeSpec): number {
  return spec.components.reduce(
    (sum, c) => sum + 1 + (c.type === "row" ? c.children.length : 0),
    0,
  );
}

const one = (text: string) => text.replace(/\s+/gu, " ").trim();

function label(c: WireframeComponent): string {
  switch (c.type) {
    case "header":
    case "text":
      return c.text;
    case "input":
    case "button":
      return c.label;
    case "list":
      return [c.title, ...c.items].filter(Boolean).join(" / ");
    case "nav_bar":
      return c.items.join(" / ");
    case "card":
      return c.title;
    case "image":
      return c.caption;
    case "row":
      return c.children.map((child) => `${child.type}: ${label(child)}`).join("; ");
  }
}

/**
 * "Title: ... | header: ... | button: ..." capped at `max` code points (an ellipsis marks the cut).
 * The labels are the team's / companion's text: callers put it between data markers.
 */
export function wireframeOutline(spec: WireframeSpec, max = 800): string {
  const parts = [
    `Title: ${one(spec.title)}`,
    ...spec.components.map((c) => `${c.type}: ${one(label(c))}`),
  ];
  const chars = Array.from(parts.join(" | "));
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : chars.join("");
}
