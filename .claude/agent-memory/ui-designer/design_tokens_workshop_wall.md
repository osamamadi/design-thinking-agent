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

**Why:** brief asked warm/playful/not childish; avoided cream+terracotta and SaaS-card defaults.
**How to apply:** reuse these tokens/patterns in later phases; don't introduce new accent colours without reason. See [[next16-app-gotchas]].
