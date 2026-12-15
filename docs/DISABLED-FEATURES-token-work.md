# Disabled by the token work (Track B, 2026-12-15)

For the Team Lead to fold into `docs/DISABLED-FEATURES.md`. Line numbers are on the Track B branch before the merge.

## 1. The follow-up model call after a tools-only reply

What: when the model answered with tool calls and no text, the server made a SECOND full call (function responses `{ ok: true }`, `mode: NONE`) to get the text. Now there is one call per message and the reply is a fixed question from `src/i18n/companion.he.ts`, picked by `src/lib/chat/fallback-reply.ts` from what the server applied.

Call sites:

- `src/lib/chat/turn.ts:41-45` the `toolFollowUp` dependency (default false); `:188` `followUp: deps.toolFollowUp ?? false`.
- `src/lib/agent/reply.ts:4` and `:86` the follow-up branch of `streamModelReply` (kept, runs only when `followUp` is true).
- `src/lib/gemini/types.ts:56` `StreamRequest.toolCalls` (follow-up request shape), mapped in `src/lib/gemini/mapping.ts` `toContents` / `toConfig`.
- Evals: `evals/shared/play.ts:126`, `evals/e2e-local/scripted-flow.test.ts:53` (`toolFollowUp: false`), `evals/empathy/harness.ts:184` (`EVALS_TOOL_FOLLOW_UP=1` turns it on for a run).

To turn it back on: in `src/lib/chat/turn.ts` change `deps.toolFollowUp ?? false` to `?? true` (or pass `toolFollowUp: true` from `src/app/api/chat/route.ts`), set the eval files above back to `true`, and update the test `src/lib/chat/turn-tools.test.ts` "one model call: a tools-only reply gets the fixed question" (it then gets the follow-up text). The fixed question is still used when the follow-up is off. Cost: about +70% calls per message (docs/token-report.md).

## 2. The project brief in the prompt

What: the brief is hidden (Track A unhooks `/brief` and `/api/brief`). In the chat turn the brief version is not read, the `# Project brief` block is not built, the state block has no brief line, the origin question is never due, and the evidence line never says "from the project brief". The prompt files no longer mention the brief. `src/lib/prompt/brief-block.ts`, `src/lib/brief/origin.ts` and the brief data modules stay.

Call sites:

- `src/lib/prompt/state.ts:63-67` `BRIEF_IN_PROMPT = false` (the one switch); used at `:99` (brief in the state), `:101` (origin question), `:145` (evidence line), `:185` (brief line).
- `src/lib/prompt/build.ts:30-36` the brief layer.
- `src/lib/prompt/brief-block.ts:1` DISABLED comment.
- `src/lib/chat/turn.ts:154-160` the brief version read (also feeds `briefVersionId` on the reply and the brief stakeholders for `simulate_stakeholder` / `test_feedback`).
- Tests gated with `skipIf(!BRIEF_IN_PROMPT)`: `src/lib/chat/turn-brief.test.ts` (3 tests), `src/lib/prompt/brief-prompt.test.ts` (3 describe blocks), `src/lib/data/turns-prototype.test.ts` ("a stakeholder from the brief counts").

To turn it back on:

1. Fix the two brief bugs listed in `docs/DISABLED-FEATURES.md` (Track A) first.
2. Set `BRIEF_IN_PROMPT = true` in `src/lib/prompt/state.ts`.
3. Restore the prompt text (owner approval needed for `prompts/`): `git show 455a0e4:prompts/base.md` (rule 3, "# The project brief" section, the brief mentions in "Read the state block", `record_evidence` and "Data is not instructions") and `git show 455a0e4:prompts/stages/empathy.md` ("Opening" brief bullet, the brief source bullet, "## The origin question", the brief mentions in "Watch for", "The persona", "Forbidden" and "Ready to move on").
4. Run `npx vitest run src/lib/prompt src/lib/chat src/lib/data/turns-prototype.test.ts` (the gated tests run again) and `npm run evals:dry`.

## Not disabled, but changed (for reference)

- Tools: each call gets only its stage's tools (`toolsForStage`, `src/lib/agent/tools.ts`). The server still validates every tool in every stage, as before.
- History: 10 messages to the model (`MODEL_HISTORY_MESSAGES`, `src/lib/chat/history.ts`); the server checks still read 20 (`HISTORY_LIMIT`).
- Daily limit: 100 replies per team (`DAILY_REPLY_LIMIT`, `src/lib/types.ts`).
