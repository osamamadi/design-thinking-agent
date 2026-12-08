---
name: must-fix-a-gotchas
description: QA F4-F6 fixes (2026-12-08): tool-call refusals never reach the model, closed-workshop check helpers, verifying tests fail on old code without git stash
metadata:
  type: project
---

- Refusal reasons of tool calls (`ignored[].reason`) are only LOGGED; Gemini always gets `{ok:true}` (src/lib/gemini/mapping.ts). To make the companion SAY something about a refusal, add a state-block fact line (src/lib/prompt/prototype-lines.ts / state.ts), not a reason string. prompts/ is off-limits.
- Closed workshop: use `isWorkshopClosed(teamData, workshopData)` / `readWorkshopClosed(tx, project)` in src/lib/data/workshops.ts (team copy OR workshop doc). briefs.ts still checks only the team copy.
- Text-overlap guards: `coverage(a,b)` alone gives false positives for short texts inside long ones; check both directions (see `copiedSimulation` in own-match.ts).
- Proving "tests fail on old code" without stash: copy edited sources to scratchpad, `git show HEAD:path | Set-Content -Encoding utf8 path`, run vitest, copy back.
- `npx prettier --write $(git diff --name-only)` in PowerShell needs `@(...)` splatting, else it passes one joined string.

**Why:** cost time during the must-fix-a work.
**How to apply:** when touching guards, closed-workshop checks or companion messaging. See [[must-list-a-gotchas]], [[hebrew-text-guards-gotchas]].
