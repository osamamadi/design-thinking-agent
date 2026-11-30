# Wireframe contract: JSON spec, validator, renderer, editor

Built now, alongside Phase 5, with sample specs. **No model calls, no saving, no tool, no new dependency.** Phase 10
connects it to the `render_wireframe` tool and to saved versions. QA level: **FULL** (validation and editing).

## Files (all owned by this task; touch nothing else)

`src/lib/wireframe/**`, `src/components/wireframe/**`, `src/app/dev/wireframe/**`, `src/i18n/wireframe.he.ts`.
Do not edit `src/i18n/he.ts` or `src/lib/types.ts` (another agent is working there). Put this feature's Hebrew strings
in `src/i18n/wireframe.he.ts`; no hardcoded UI text in components.

## Spec

```ts
interface WireframeSpec { version: 1; title: string; components: WireframeComponent[] }
```

| `type` | Fields (`?` optional) | Limits (code points) |
|---|---|---|
| `header` | `text` | 60 |
| `text` | `text` | 280 |
| `input` | `label`, `inputType`: text, multiline, search, select, checkbox; `placeholder?` | 40, 60 |
| `button` | `label`, `variant`: primary, secondary | 30 |
| `list` | `items` (1–6), `title?` | 80 each, 60 |
| `card` | `title`, `text?`, `buttonLabel?` | 60, 200, 30 |
| `image` | `caption` (a placeholder box; never loads anything) | 60 |
| `nav_bar` | `items` (2–5), `activeIndex?` | 20 each |
| `row` | `children` (2–3 components of any type except `row` and `nav_bar`) | — |

- Simple layout only: components stack from the top; a `row` puts its children side by side (and may wrap or stack at
  narrow widths so 375px never scrolls sideways). No nesting beyond a row. No colours, sizes, CSS, HTML, URLs or code
  anywhere in the spec.
- `title` ≤ 60. 1–20 top-level components; at most 30 components counting row children. At most one `nav_bar`,
  top level, drawn at the bottom of the screen frame.
- Every component has an `id` (unique inside the spec). **Input from the model has no ids**: the validator assigns
  stable ids (`c1`, `c2`, …) and keeps valid existing unique ids.
- Text is always rendered as plain text. Markup in a string shows literally.

## Validator (`src/lib/wireframe/schema.ts`, pure, no library)

`validateWireframe(input: unknown): { ok: true; spec: WireframeSpec } | { ok: false; errors: {path, code}[] }`.
Refuse: unknown component types, unknown fields at any level, wrong types, missing or empty required strings, limit
breaches, nested rows, a second `nav_bar`, `activeIndex` out of range, duplicate ids, non-objects, and very large input
(cap the serialised size). Strings are trimmed; control characters (and bidirectional override characters) are removed.
Never throw on any input, and never trust prototype keys such as `__proto__`.

Also export `WIREFRAME_JSON_SCHEMA`: the same rules as neutral JSON Schema (`additionalProperties: false`
everywhere), which Phase 10 will use in the tool definition. A test keeps it in step with the validator (types and
field names).

## Edits (`src/lib/wireframe/ops.ts`, pure)

Change a text field (including list items, nav items, card fields and the title); move a component up or down at the
top level; move a child within its row. Components cannot be added or removed. Every result must pass the validator;
an invalid edit (empty required label, too long) returns an error and leaves the spec unchanged.

## UI (`src/components/wireframe/`)

- `WireframeView({ spec })`: low-fidelity (greys, outlines, simple shapes, clearly a sketch, using existing design
  tokens), `dir="rtl"`, `dir="auto"` for text, light and dark, no sideways scroll at 375px, long Hebrew and long
  unbroken words wrap. Controls in the sketch are not interactive and are hidden from the tab order; the sketch has a
  sensible reading order and an accessible name.
- `WireframeEditor({ spec, onSave, saving?, error?, onDiscard? })`: edit labels and the order. `spec` is compared
  by value (an equal spec as a new object changes nothing); edits made while a save is in flight stay as unsaved
  changes, and a different spec arriving over unsaved edits keeps them and says so. `onDiscard` lets the parent clear
  its `error`. Up/down buttons (keyboard and touch;
  drag is not required), focus stays on the moved item, moves are announced. A live preview. Save and discard; save is
  disabled when nothing changed or something is invalid. `onSave(spec)` gets a validated spec.
- Also Loading, Empty (no wireframe yet) and Error states, including "this saved wireframe is not valid".

## Samples and dev page

`src/lib/wireframe/samples.ts`: at least four specs in Hebrew (a form screen, a list with a nav bar, cards in a row,
and a worst case at every limit with long unbroken words and mixed Hebrew/English), plus invalid samples for tests.
`/dev/wireframe` (404 in production): choose a sample, view it at full and 375px width, open the editor, see what
`onSave` would send, and see each state.

## Acceptance criteria

1. The validator accepts all valid samples and refuses each invalid case, with unit tests.
2. The renderer shows every component type in RTL at 375px with no sideways scroll, in light and dark.
3. A user can edit labels and reorder components with mouse, touch and keyboard.
4. No HTML or code from a spec is ever executed or interpreted.
5. `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass.
