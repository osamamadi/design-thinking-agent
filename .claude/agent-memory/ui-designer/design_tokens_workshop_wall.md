---
name: design-tokens-workshop-wall
description: Design Thinking Agent visual direction "workshop wall" - palette, stage colours, fonts, radii, key UI patterns chosen in Phase 1
metadata:
  type: project
---

Visual direction (Phase 1, 2026-11-24): "workshop wall" - whiteboard paper, marker-indigo ink, six stage colours as sticky notes. Tokens live in src/app/globals.css (CSS vars --c-*, mapped in @theme inline; dark via [data-theme="dark"] + pre-hydration script in layout.tsx, key `dta.theme`).

- Light: paper #f6f5f1, surface #fff, ink #1f1b2e, muted #5b5670, faint #6a657e, primary #4433cc, note (post-it) #ffd84d.
- Dark: paper #14121c, surface #1d1a28, ink #f1eff7, primary #9488ff (text on it is dark).
- Stages (fill / ink / soft tokens): empathy rose, define orange, ideate-divergent gold ("diverge"), ideate-convergent green ("converge"), prototype blue, test violet. Light fills of define/diverge are <3:1 on white, so filled nodes get an ink-coloured border; text always uses the *-ink token (all >=5:1).
- Font: Rubik only (has hebrew+arabic+latin; Heebo/Assistant lack Arabic) + JetBrains Mono for code.
- Radii hierarchy xs4/sm8/md12/lg18/xl28; plum-tinted shadows; --shadow-note for post-its.
- Patterns: student bubble = post-it tint at inline END, companion = white card at START with logo avatar; StartNewCard is the one tilted post-it; StageJourneyBar is the signature element.
- Bidi: use textDir() from components/ui/bidi.ts instead of dir="auto" for titles/messages (a Hebrew sentence opening with an English term must stay RTL). Hebrew one-letter prefix before English uses U+2011 non-breaking hyphen.

- Phase 2 (2026-11-24) stage UI: a quiet StageStrip row under the journey bar (TopBar `bottom` slot) = current stage label + back control (icon-only <sm) + persona chip at the inline end. StageTransitionCard = next stage's soft tint with a tilted, numbered sticky note in the stage fill (the one playful element); success is a small tinted note that self-dismisses. Popovers anchor to the strip (`anchor="container"`, width min(20rem,100%)) so they never overflow at 375px. Stage action errors use he.stage.errors (he.errors is developer-owned and says "your message was saved"). The failed button turns into "נסו שוב" instead of adding a third button.

- Phase 3 (2026-11-25) team UI: student flow screens (/consent, /join, /team in route group `(flow)`) = shell-less FlowFrame (brand row, numbered 3-step trail, one card); each screen gates itself with `useFlowGate(screen, hold)`, AppFrame gates the shell. Codes = one big LTR tracked input (CodeInput, normalises paste, ticks fill under it), never split cells. The team code lives on a taped, tilted post-it (TeamCodeNote) - the playful object on /team reveal and home (replaced StartNewCard). Consent: both answers same `secondary` weight (no nudging). Chat: mine = post-it tint at END, teammates = `bg-surface-2` note at START with their avatar, name row only on the first of a run; team identity = avatar stack + name button opening a members popover (touch-friendly, not hover tooltips). 404 = dashed empty note slot with a pin (NotFoundView, reusable inside the shell). Popover gained `side="top"` + `rootClassName`; Avatar gained `xs`.

- Phase 3 admin (2026-11-25, src/components/admin, props-only; hooks live in thin screens under app/(app)/admin with AdminGate checking role BEFORE mounting fetchers): quiet lecturer tool, no new colours. Lists = ONE sheet with divided rows (never a card per item); md+ teams = real <table> with stretched-link rows, <md = same rows stacked in the sheet. Signature = StageTag: stage dot + label + six-tick mini journey (ticks up to current in their own stage fills) so a column of teams scans at a glance. Join code reveal reuses TeamCodeNote (gained `heading`/`copyLabels`). Persona = empathy-soft pinned note; stage history = vertical thread with stage-ringed dots; events = one line each, icon tint only for signals (shortcut/paste = define, transition = primary, artifact = empathy). Destructive confirm = inline danger-soft strip, not a modal. Relative times via shared useSyncExternalStore clock (components/admin/time.ts; server snapshot 0 -> absolute date). Dev showcase /dev/admin.

- Phase 4 (2026-11-25) "העבודה שלנו" panel (src/components/artifacts, one ArtifactsBoard reused by chat + admin "תוצרים" tab): sections carry the dot of the stage that made them (persona empathy, problem/values define, ideas diverge, ratings/chosen converge). HMW = loudest text (define-soft box, text-lg). Ideas: team = yellow bg-note post-it, motion-safe tilt, pencil + name; companion = straight white card, dashed indigo border, logo + "המלווה". Chosen = converge ring + "נבחר" chip. Ratings = 3x3 positions in a 2x2 (medium sits on the midline), dots styled like their notes; DFV levels = word + 3-bar meter. Updated = indigo halo (animate-flash in globals.css) + "עודכן" label that stays under reduced motion. Placement: side panel at inline END (nav owns start) from md (768), bottom sheet below md; toggle chip replaced PersonaChip in the StageStrip `end` slot; unread dot on it. Logo has a hard size-9: override with `size-4!`.

**Why:** brief asked warm/playful/not childish; avoided cream+terracotta and SaaS-card defaults.
**How to apply:** reuse these tokens/patterns in later phases; don't introduce new accent colours without reason. See [[next16-app-gotchas]].
