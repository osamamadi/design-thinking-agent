import {
  SquareCheck,
  Columns3,
  Heading1,
  Image as ImageIcon,
  List,
  PanelBottom,
  RectangleHorizontal,
  SquareStack,
  TextCursorInput,
  Type,
  type LucideIcon,
} from "lucide-react";
import { wf } from "@/i18n/wireframe.he";
import type { TextTarget } from "@/lib/wireframe/ops";
import { FIELDS, type WireframeComponent } from "@/lib/wireframe/types";

export const TYPE_ICONS: Record<WireframeComponent["type"], LucideIcon> = {
  header: Heading1,
  text: Type,
  input: TextCursorInput,
  button: RectangleHorizontal,
  list: List,
  card: SquareStack,
  image: ImageIcon,
  nav_bar: PanelBottom,
  row: Columns3,
};

export function iconFor(c: WireframeComponent): LucideIcon {
  return c.type === "input" && c.inputType === "checkbox" ? SquareCheck : TYPE_ICONS[c.type];
}

export interface FieldDef {
  target: TextTarget;
  label: string;
  max: number;
  optional: boolean;
}

const max = (c: WireframeComponent, field: string) => FIELDS[c.type][field]?.max ?? 0;

/** The texts the editor offers for one component, in reading order. */
export function fieldsOf(c: WireframeComponent): FieldDef[] {
  const f = (
    field: "text" | "label" | "placeholder" | "title" | "caption" | "buttonLabel",
    label: string,
  ): FieldDef => ({
    target: { kind: "field", id: c.id, field },
    label,
    max: max(c, field),
    optional: !FIELDS[c.type][field]?.required,
  });
  const items = (list: string[], label: (n: number) => string): FieldDef[] =>
    list.map((_, i) => ({
      target: { kind: "item", id: c.id, index: i },
      label: label(i + 1),
      max: max(c, "items"),
      optional: false,
    }));

  switch (c.type) {
    case "header":
    case "text":
      return [f("text", wf.fields.text)];
    case "input":
      return c.inputType === "checkbox"
        ? [f("label", wf.fields.label)]
        : [f("label", wf.fields.label), f("placeholder", wf.fields.placeholder)];
    case "button":
      return [f("label", wf.fields.label)];
    case "list":
      return [f("title", wf.fields.listTitle), ...items(c.items, wf.fields.item)];
    case "card":
      return [
        f("title", wf.fields.cardTitle),
        f("text", wf.fields.text),
        f("buttonLabel", wf.fields.buttonLabel),
      ];
    case "image":
      return [f("caption", wf.fields.caption)];
    case "nav_bar":
      return items(c.items, wf.fields.navItem);
    case "row":
      return [];
  }
}

const SNIPPET = 24;

/** "כפתור „שליחה”": the type plus the start of its main text, for move labels and announcements. */
export function nameOf(c: WireframeComponent): string {
  const main =
    c.type === "header" || c.type === "text"
      ? c.text
      : c.type === "input" || c.type === "button"
        ? c.label
        : c.type === "card"
          ? c.title
          : c.type === "image"
            ? c.caption
            : c.type === "list"
              ? (c.title ?? c.items[0])
              : "";
  const chars = Array.from(main);
  const snippet = chars.length > SNIPPET ? `${chars.slice(0, SNIPPET).join("")}…` : main;
  return wf.editor.name(wf.types[c.type], snippet);
}

/**
 * Accessible names of a slip's up/down buttons. They include the place (and, inside a row, the
 * row's own place), so they stay unique even for rows or identical truncated texts.
 */
export function moveLabels(
  c: WireframeComponent,
  place: number,
  rowPlace?: number,
): { up: string; down: string } {
  const name = nameOf(c);
  return rowPlace === undefined
    ? { up: wf.editor.moveUp(name, place), down: wf.editor.moveDown(name, place) }
    : {
        up: wf.editor.moveEarlier(name, place, rowPlace),
        down: wf.editor.moveLater(name, place, rowPlace),
      };
}
