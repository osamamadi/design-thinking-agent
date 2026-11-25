---
name: hebrew-text-guards-gotchas
description: Traps when writing Hebrew/Arabic word-matching guards (final letters, prefixes, word order of levels) and debugging vitest output here
metadata:
  type: project
---

- Hebrew FINAL letters (ם ן ך ף ץ) break `startsWith`/prefix matching: "ישים" (final mem) is not a prefix of "ישימות". `words()` in `src/lib/stage/text-match.ts` normalises finals; any new lexicon list must go through `withoutFinals` too (levels.ts does `normal(...)`).
- Prefix stripping (ו ה ב ל מ ש כ) is length-dependent ("שקט" is not stripped, "שקטים" becomes "קטים"), so compare ALL forms of both words (`wordForms` + `sameWord`), never one stem per side.
- Level/criterion pairing: Hebrew/Arabic put the level after the criterion, English before ("high feasibility"). Split clauses on commas and read a clause that starts with a level as level-first.
- Module-level `const` helpers used in other top-level consts must be declared first (TDZ at import time).
- `console.log` from vitest tests does not show in this repo's output; to debug, `throw new Error(JSON.stringify(x))` in a scratch test. Never `cat > file` without a heredoc in Bash (waits on stdin, hangs 2 min).

**Why:** cost several test cycles while building the Phase 4 guards (2026-11-25).
**How to apply:** before touching `src/lib/stage/{text-match,levels,*-guards}.ts` or adding Hebrew keyword lists. See [[data-layer-gotchas]].
