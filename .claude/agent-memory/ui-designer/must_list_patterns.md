---
name: must-list-patterns
description: MUST-list (2026-12) UI patterns - /end screen, questionnaire card, simulation styling, wireframe editor dialog, brief a11y fixes, Browser-pane testing quirks
metadata:
  type: project
---

Design decisions from track C of the MUST list (branch must-c, 2026-12-07). Builds on [[design-tokens-workshop-wall]].

- /end lives in the (flow) group with FlowFrame width "page"; the StepTrail shows only for screens in FLOW_ORDER. The order is header (back link only while the workshop is open, a lock note when it is closed, then the StagePath), then the questionnaire, then the summary ArtifactsBoard audience="summary".
- Questionnaire card: items and answer words come ONLY from the definition, verbatim, with `dir="auto"`. Answers are binary sr-only radios styled as two equal buttons. The card is voluntary: Submit (needs 1 answer) and Skip are equal weight, and partial answers are OK. When `verified:false` it shows a "sample" note. It returns null when unavailable.
- Simulation = a dashed border plus a hatched header strip plus a solid ink "סימולציה" chip with the Drama icon. It must never look like real evidence. User text wraps (break-anywhere), never truncate.
- Wireframe editor: a full-screen portal dialog that stays mounted so edits survive closing. A conflict keeps the team's edits and rebases on the latest. The edit button is disabled at the cap of 20 versions.
- Brief fixes pattern: a sticky footer plus `[&_*]:scroll-mb-[calc(var(--wf-bar)+1rem)]`; an always-mounted sr-only role=status for announcements; disabled Save explained through aria-describedby; refocus the field via `[data-brief-field]` after the compare buttons.

**Why:** the research paper requires the questionnaire wording untouched, and simulations must be clearly marked as not real data.
**How to apply:** reuse these patterns for later phases (Arabic UI, admin views). In Browser-pane 375px emulation, screenshots can look cropped (the frame is 469 wide), so measure with getBoundingClientRect before "fixing" overflow.
