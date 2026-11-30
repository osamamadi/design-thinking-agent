// Wireframe spec (docs/wireframe-contract.md). A low-fidelity screen sketch described as data:
// no colours, sizes, CSS, HTML, URLs or code. Pure types and limits, shared by the validator,
// the edit operations, the JSON Schema and the UI.

export const INPUT_TYPES = ["text", "multiline", "search", "select", "checkbox"] as const;
export type InputType = (typeof INPUT_TYPES)[number];

export const BUTTON_VARIANTS = ["primary", "secondary"] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

export interface HeaderComponent {
  id: string;
  type: "header";
  text: string;
}
export interface TextComponent {
  id: string;
  type: "text";
  text: string;
}
export interface InputComponent {
  id: string;
  type: "input";
  label: string;
  inputType: InputType;
  placeholder?: string;
}
export interface ButtonComponent {
  id: string;
  type: "button";
  label: string;
  variant: ButtonVariant;
}
export interface ListComponent {
  id: string;
  type: "list";
  items: string[];
  title?: string;
}
export interface CardComponent {
  id: string;
  type: "card";
  title: string;
  text?: string;
  buttonLabel?: string;
}
export interface ImageComponent {
  id: string;
  type: "image";
  caption: string;
}
export interface NavBarComponent {
  id: string;
  type: "nav_bar";
  items: string[];
  activeIndex?: number;
}

/** What a row may hold: anything except another row or a nav bar. */
export type RowChild =
  | HeaderComponent
  | TextComponent
  | InputComponent
  | ButtonComponent
  | ListComponent
  | CardComponent
  | ImageComponent;

export interface RowComponent {
  id: string;
  type: "row";
  children: RowChild[];
}

export type WireframeComponent = RowChild | NavBarComponent | RowComponent;
export type ComponentType = WireframeComponent["type"];

export interface WireframeSpec {
  version: 1;
  title: string;
  components: WireframeComponent[];
}

export const COMPONENT_TYPES = [
  "header",
  "text",
  "input",
  "button",
  "list",
  "card",
  "image",
  "nav_bar",
  "row",
] as const satisfies readonly ComponentType[];

/** Every string field that can be edited as one value (list/nav items are edited by index). */
export type TextField = "text" | "label" | "placeholder" | "title" | "caption" | "buttonLabel";

/** Field rules per component type. `required` strings must be non-empty after cleaning. */
export interface FieldRule {
  kind: "string" | "enum" | "items" | "index" | "children";
  required: boolean;
  /** Max code points (strings, and each item of `items`). */
  max?: number;
  values?: readonly string[];
  minItems?: number;
  maxItems?: number;
}

export const FIELDS: { [T in ComponentType]: Record<string, FieldRule> } = {
  header: { text: { kind: "string", required: true, max: 60 } },
  text: { text: { kind: "string", required: true, max: 280 } },
  input: {
    label: { kind: "string", required: true, max: 40 },
    inputType: { kind: "enum", required: true, values: INPUT_TYPES },
    placeholder: { kind: "string", required: false, max: 60 },
  },
  button: {
    label: { kind: "string", required: true, max: 30 },
    variant: { kind: "enum", required: true, values: BUTTON_VARIANTS },
  },
  list: {
    items: { kind: "items", required: true, max: 80, minItems: 1, maxItems: 6 },
    title: { kind: "string", required: false, max: 60 },
  },
  card: {
    title: { kind: "string", required: true, max: 60 },
    text: { kind: "string", required: false, max: 200 },
    buttonLabel: { kind: "string", required: false, max: 30 },
  },
  image: { caption: { kind: "string", required: true, max: 60 } },
  nav_bar: {
    items: { kind: "items", required: true, max: 20, minItems: 2, maxItems: 5 },
    activeIndex: { kind: "index", required: false },
  },
  row: { children: { kind: "children", required: true, minItems: 2, maxItems: 3 } },
};

export const LIMITS = {
  title: 60,
  minTopLevel: 1,
  maxTopLevel: 20,
  /** Top-level components plus every row child. */
  maxTotal: 30,
  /** Serialised input size cap (UTF-16 units of JSON.stringify). A full legal spec is far below. */
  maxInputChars: 64_000,
  /** Kept ids must look like this (generated ids are c1, c2, ...). */
  idPattern: /^[A-Za-z0-9_-]{1,40}$/,
  /** The validator stops collecting after this many errors. */
  maxErrors: 50,
} as const;

export type WireframeErrorCode =
  | "not_object"
  | "too_large"
  | "unknown_field"
  | "unknown_type"
  | "wrong_type"
  | "required"
  | "empty"
  | "too_long"
  | "too_few"
  | "too_many"
  | "bad_value"
  | "bad_version"
  | "bad_id"
  | "duplicate_id"
  | "nested_row"
  | "nav_bar_in_row"
  | "second_nav_bar"
  | "active_index";

export interface WireframeError {
  /** Dotted path into the input, e.g. `components[2].children[0].label`; "" for the root. */
  path: string;
  code: WireframeErrorCode;
}

export type WireframeResult =
  { ok: true; spec: WireframeSpec } | { ok: false; errors: WireframeError[] };
