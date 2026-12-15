---
name: token-work-gotchas
description: Offline token measurement (LocalTokenizer), one-call-per-message design, stage tools, brief switch, and the cross-track traps of adding an EventType (simplify-2w Track B, 2026-12-15)
metadata:
  type: project
---

- Offline token counts: `new LocalTokenizer("gemini-2.5-flash")` from `@google/genai/tokenizer/node`; its model file is cached in `%TEMP%\vertexai_tokenizer_model`, so no network. `countTokens(toContents(req), { systemInstruction, tools })`. Capture real requests by wrapping the provider around `runConversation` / `runStageConversation` (evals) in a temporary `evals/*.tmp.test.ts`; write results to a scratchpad JSON (vitest hides console.log). Delete the script before committing.
- Windows checkout reads prompts as CRLF: ~270 extra tokens per call vs Vercel (LF). `buildSystemPrompt` now normalises `\r\n`; measure with LF.
- One model call per message: tools-only replies get a fixed question (`src/i18n/companion.he.ts`, picked from `tools.applied` inside `completeTurn` via `fallbackText`). The follow-up path stays behind `ChatTurnDeps.toolFollowUp` (default false).
- Each call gets `toolsForStage(stage)`; the server still validates every tool everywhere. Brief is out of the prompt behind `BRIEF_IN_PROMPT` in `src/lib/prompt/state.ts`; brief tests are `skipIf(!BRIEF_IN_PROMPT)`.
- Adding an `EVENT_TYPES` value breaks typecheck in `src/components/admin/EventsTimeline.tsx` (ICONS Record) and `src/i18n/he.ts` (`admin.eventTypes`), both outside Track B: tell the lead up front. `EXPORTED_EVENT_KEYS` filters data keys, not event types.
- Python edits of CRLF files: replace `\n` in the search string with the file's newline first, or the assert fails (an insert after `import {` once hit the vitest import line).

**Why:** cost several cycles in simplify-2w Track B.
**How to apply:** before measuring tokens, touching the chat turn/tools/prompt layers, or adding event types. See [[gemini-tools-gotchas]], [[evals-gotchas]], [[windows-shell-edit-gotchas]].
