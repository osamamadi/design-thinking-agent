# Token report: one call per message, smaller requests (Track B, 2026-12-15)

Measured offline, no Gemini call: every stage's diligent conversation (`evals/empathy/conversations/diligent-student.json`, `evals/<stage>/conversations/diligent-team.json`) was played through the real chat turn (`src/lib/chat/turn.ts`) with the scripted providers, every request the turn built was captured, mapped with the real `toContents` / `toConfig`, and counted with `LocalTokenizer` from `@google/genai/tokenizer/node` (gemma3 tokenizer, the one the SDK maps Gemini 2.x/3 models to). The measurement script was temporary and is deleted.

"Full window" = the last request of the stage with a full history window (before 20 messages, after 10), filled with the stage's own student messages and real companion replies from the saved Phase 4 Gemini report (average 78 tokens per reply, 52 per student message). Prompt files counted with LF line endings, as on Vercel. No brief (the eval projects have none; the brief is now out of the prompt anyway).

## Input tokens per model call (full window)

| Stage             | Before: system / tools / history = total | After: system / tools / history = total | Saved |
| ----------------- | ---------------------------------------- | --------------------------------------- | ----- |
| Empathy           | 5,980 / 1,294 / 1,407 = **8,681**        | 4,848 / 248 / 753 = **5,849**           | 33%   |
| Define            | 6,255 / 1,294 / 1,313 = **8,862**        | 5,494 / 303 / 629 = **6,426**           | 27%   |
| Ideate-divergent  | 5,994 / 1,294 / 1,188 = **8,476**        | 5,278 / 223 / 574 = **6,075**           | 28%   |
| Ideate-convergent | 6,424 / 1,294 / 1,454 = **9,172**        | 5,701 / 323 / 747 = **6,771**           | 26%   |
| Prototype         | 6,440 / 1,294 / 1,128 = **8,862**        | 5,647 / 661 / 542 = **6,850**           | 23%   |
| Test              | 5,847 / 1,294 / 1,099 = **8,240**        | 5,054 / 574 / 521 = **6,149**           | 25%   |

Before matches the planning reference (8.7k-9.2k); after is 5.8k-6.9k, under the 6.8k-7.9k target.

System prompt layers (tokens, before -> after): base 3,043 -> 2,356 (brief section and the Empathy-only tool texts out); guardrails 312 -> 312; stage files 1,690-2,365 -> 1,599-2,298 (duplicated reply-length lines and brief text out); artifacts block unchanged (87-817); state block 148-192 -> 133-177 (the brief line is gone).

## Model calls per student message

- Before: 1 call, plus a second full-size call whenever the model answered with tool calls only. In the saved real Gemini run (Define, Phase 4) every turn with tool calls needed the follow-up: 17 calls for 7 turns (diligent) and 8 for 4 (lazy), 2.0-2.4 per message including re-sends after errors. The dry scripts have tool calls in 30 of 38 turns (79%).
- After: exactly 1 (retries after errors excepted). A tools-only reply gets a fixed Hebrew question matched to what was saved (`src/i18n/companion.he.ts`).

## Per student message and per student per session (estimate)

|                                | Before                    | After           |
| ------------------------------ | ------------------------- | --------------- |
| Calls per message              | ~1.7 (1 + 70% tools-only) | 1               |
| Input tokens per message       | ~14,800 (8,716 x 1.7)     | ~6,350          |
| Output + thinking per message  | ~820 (1.7 x (80 + 400))   | ~230 (80 + 150) |
| Input per student per session  | ~222,000                  | ~95,000         |
| Output per student per session | ~12,300                   | ~3,500          |
| Cost per student per session   | ~$0.15                    | ~$0.06          |

Assumptions (change them and scale linearly):

- A session = 15 student messages per student (a team of 4 sends about 60 messages in a 90-minute class).
- Tools-only rate before: 70% of messages (real Define run: 5 of 7 turns).
- Reply text: 80 tokens (real average 78). Thinking: about 400 tokens per call at the default level, about 150 at `thinkingLevel: LOW`. Thinking was NOT measured offline; the new `[usage]` log lines and `model_usage` events give the real numbers.
- Price: $0.50 per 1M input tokens and $3.00 per 1M output tokens (thinking billed as output). This is a placeholder for a Flash-class model; check the price of the model in `GEMINI_MODEL` on Google's pricing page.
- Not counted: Google's implicit caching. The static prefix (tools + base + guardrails + stage file, about 4.9k-6k tokens) is now identical for every call of a stage, so cached input may be billed lower; the real share shows in `cachedTokens` of `model_usage`.

## What changed (src)

- One call per message: follow-up off by default (`ChatTurnDeps.toolFollowUp`, `src/lib/chat/turn.ts`), fixed reply in `src/lib/chat/fallback-reply.ts`.
- Only the current stage's tools: `toolsForStage` (`src/lib/agent/tools.ts`), `update_artifact` with that stage's types and parameters only.
- History 10 messages (`MODEL_HISTORY_MESSAGES`, `src/lib/chat/history.ts`); the server still reads 20 for its own checks.
- `thinkingConfig: { thinkingLevel: LOW }` for Gemini 3+ (`thinkingConfigFor`, `src/lib/gemini/mapping.ts`; field names checked in the installed `@google/genai` 3.6.1 types). Gemini 1.x/2.x models keep their default (they use `thinkingBudget`).
- Brief out of the prompt (`BRIEF_IN_PROMPT = false`), duplicated prompt text removed, prompt files normalised to LF.
- Real usage per call: `[usage]` log line and a `model_usage` project event (counts only).
