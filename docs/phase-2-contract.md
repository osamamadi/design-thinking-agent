# Phase 2 contract (Team Lead -> developer, ui-designer)

Spec: `docs/phase-2.md` (Steps 1-6). Product background: `docs/PLAN.md`. Project rules: `CLAUDE.md`, `AGENTS.md`
(Next.js 16: read `node_modules/next/dist/docs/` before using any Next API).
Agents run ONE AT A TIME on master, no worktrees. Each agent builds on the latest code, does not touch files it does
not own, and reports any needed change outside its files. Types live in `src/lib/types.ts` (already updated by the
Team Lead; ask before changing). New UI strings go in `src/i18n/he.ts`. No new dependencies.

## Run order and ownership

| #   | Agent       | Scope                                                                                         |
| --- | ----------- | --------------------------------------------------------------------------------------------- |
| A   | developer   | Steps 1-4: data, stage rules, intensity, prompt builder, tools, `/api/stage`, hooks           |
| B   | ui-designer | Real stage bar + back control, "move to Define" card, persona chip (UI only, uses A's hooks)  |
| C   | developer   | Step 5 prompt files (`prompts/**`) and Step 6 evals (`evals/**`, `npm run evals`)             |
| QA  | qa-tester   | One short targeted check at the end (see Team Lead's brief)                                   |

File ownership:

- **A (developer)**: `src/lib/types.ts` (only if asked), `src/lib/data/**`, `src/lib/stage/**` (new), `src/lib/agent/**`
  (new), `src/lib/prompt/**` (new), `src/lib/gemini/**`, `src/lib/chat/turn.ts` (+ tests), `src/lib/chat/ndjson.ts`
  only if needed, `src/lib/hooks/stage.ts` (new) + `src/lib/hooks/index.ts`, `src/app/api/chat/route.ts`,
  `src/app/api/stage/route.ts` (new), `next.config.ts` (only `outputFileTracingIncludes`), and temporary stub prompt
  files in `prompts/` so tests can run (C replaces them with the final text).
- **B (ui-designer)**: `src/components/**` (new `chat/StageTransitionCard.tsx`, `gamification/StageBackControl.tsx` or
  similar, `chat/PersonaChip.tsx`), edits to `ChatView.tsx` / `StageJourneyBar.tsx`, and the new keys in `src/i18n/he.ts`.
  Never imports Firebase; props-driven; consumes `useStageActions` and `useConversation` from `@/lib/hooks`.
- **C (developer)**: `prompts/**` (final text), `evals/**`, the `evals` script in `package.json`, `vitest.evals.config.ts`
  (or equivalent), tests for the eval checks.

## Data (Step 1)

Conversation doc `users/{uid}/conversations/{id}` (types: `Conversation` in `src/lib/types.ts`):

| Field                      | Notes                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------- |
| `stage`                    | `StageId`; stage ids keep their existing hyphens (`ideate-divergent`). New docs: `empathy`.    |
| `stageEnteredAt`           | epoch ms (stored as Timestamp by the admin store, because the key ends with `At`)             |
| `stageHistory`             | array of `StageHistoryEntry` (`at` is a plain number inside the array)                        |
| `completedStages`          | stages the student moved forward out of; going back trims it to stages before the target      |
| `questionsAnsweredInStage` | number, reset to 0 on every stage change (forward or back)                                    |
| `messagesInStage`          | number, +2 per completed turn, reset on stage change; copied into the history entry on exit   |
| `artifacts.persona`        | `{ content, updatedAt }`, kept when moving between stages                                     |
| `pendingTransition`        | `{ to, reason, suggestedAt }` or `null` (Firestore: write `null`, never an empty map)          |
| `shortcutRequests`         | number, +1 per valid `flag_shortcut_request`                                                  |

- `toConversation` fills defaults for older docs (`stageEnteredAt = createdAt`, `[]`, `0`, `{}`, `null`).
- Only the server (Admin SDK) writes these fields. `firestore.rules` already blocks client writes; do not loosen it.
- REMINDER (the Step 0 bug): never write an empty map with `merge: true`; it replaces the saved map.
- Idempotency stays: a resent student message counts nothing twice.

## Stage rules (`src/lib/stage/`, pure functions, unit-tested)

- Order is `STAGES` in `types.ts`. `nextStage(stage)`, `isEarlier(a, b)`.
- **Intensity** from `questionsAnsweredInStage`: 0-1 `HIGH`, 2-3 `MEDIUM`, 4+ `LOW`. Exception: stage
  `ideate-divergent` is `LOW`-style permissive from the first student idea (keep as an explicit, tested exception).
- **Question answered** = the student message has MORE than 3 words (split on whitespace, trimmed, so >= 4) AND the
  previous companion message (the last companion message before it) contains a question mark (`?` or `؟`). Counted once per
  student message, including the current one when the state block is built. Persist the increment in the same transaction
  as the reply (`completeTurn`).
- **validateTransition(conversation, to)**: `to` must be exactly the next stage; `questionsAnsweredInStage >= 2`; the
  stage's required artifact exists (only `empathy` -> `artifacts.persona`; other stages have none yet, leave a table as the
  extension point). Returns `{ ok: true } | { ok: false, reason }`.
- **Transition conditions met** (for the state block) = `validateTransition` against the next stage is ok.
- **Apply transition** (one function, used by `/api/stage`): sets `stage`, `stageEnteredAt`, resets counters, appends a
  `stageHistory` entry (`initiatedBy`: `agent` when confirming a pending suggestion, `student` when going back),
  adds the old stage to `completedStages` when moving forward, clears `pendingTransition`.
- **Back**: allowed to any earlier stage at any time, no conditions. Artifacts stay.

## Prompt layering (Step 2, `src/lib/prompt/`)

`buildSystemPrompt(state)` returns one string, in this order: `prompts/base.md`, `prompts/guardrails.md`,
`prompts/stages/<file>.md`, artifacts block (only if a persona exists), state block (2-3 lines: stage, intensity,
questions answered, whether transition conditions are met). The last 20 messages are the chat history, not part of this
string. Stage file name = stage id with `-` -> `_` (`ideate-divergent` -> `ideate_divergent.md`).
Files are read once per server instance (module-level cache). Because the stage file name is dynamic, add
`outputFileTracingIncludes` for the API routes in `next.config.ts` so Vercel ships `prompts/**` (check the Next 16 docs for
the exact option and route keys). The state block wording is the developer's, English, short, and explains what each
intensity level means in one line each (the rules themselves live in `prompts/base.md`, owned by C; A only names the level).

## Tools (Step 4, `src/lib/agent/`)

Gemini function calling via `@google/genai` (read its types in `node_modules/@google/genai`). Tool declarations:

- `update_artifact({ type: "persona", content })`: `type` must be `persona`; `content` non-empty string, trimmed, max 4000 chars.
- `suggest_stage_transition({ to, reason })`: validated with `validateTransition` AFTER `update_artifact` of the same turn.
  Valid -> writes `pendingTransition`. Invalid -> ignored. `reason` max 300 chars.
- `flag_shortcut_request({ kind })`: `kind` one of `persona | ideas | report | other` (unknown values become `other`);
  increments `shortcutRequests`.

Rules: every call is validated on the server, an invalid call is ignored and logged with `console.error`-style server
logging (the existing `log` dependency), never sent to the client. Tool calls are applied only when the turn finishes
with status `complete`, inside the same transaction as the reply. Streaming must not break: `ModelProvider.stream` now
yields chunks of `{ type: "text", text } | { type: "tool_call", name, args }`; text is forwarded as `delta` events
immediately, tool calls are collected silently. If the model returns tool calls but no text, run ONE follow-up call
(function responses `{ ok: true }`) to get the text; make the follow-up switchable off in `ChatTurnDeps` (the evals turn it
off). Update the scripted test provider and existing tests accordingly. `ndjson` events stay as they are (the card is driven
by the conversation document listener, not by the stream).

## `POST /api/stage` (Step 4, developer)

Body `StageActionBody`, response `StageActionResult` (JSON, `Cache-Control: no-store`), Bearer ID token like `/api/chat`.

- `confirm`: requires a `pendingTransition`; re-validates it with `validateTransition` (stale -> `not_allowed`, and clear it);
  applies the transition with `initiatedBy: "agent"`.
- `dismiss`: sets `pendingTransition` to `null`.
- `back`: `to` must be strictly earlier than the current stage, else `not_allowed`.
- Unknown conversation -> `not_found`. Bad body -> `invalid_request`. No/invalid token -> `unauthorized`.
- All in one transaction. Idempotent: confirming twice does not move twice.

Hook `useStageActions(conversationId): UseStageActionsResult` in `src/lib/hooks/stage.ts`, exported from
`@/lib/hooks`. It gets the ID token like `useChat`, calls `/api/stage`, sets `pending` and `error`, never throws.

## UI (Step 1 + Step 4, ui-designer, Hebrew, RTL, logical CSS only)

All of these have Loading, Empty and Error states where they apply, work from 375px, light + dark, and respect
`prefers-reduced-motion`. Every string in `he.ts`.

1. **Stage bar** (already reads `conversation.stage`): keep it driven by the real `stage` and `completedStages`; remove
   any remaining mock. Add a small **go-back control** in the stage bar: from a stage past `empathy`, earlier stages can be
   chosen (menu or clickable earlier nodes, designer's choice, keyboard accessible) with a short confirmation
   ("לחזור ל-Empathy? ההתקדמות והתוצרים נשמרים"). Calls `goBack(to)`. Shows pending and error states. Hidden at `empathy`.
2. **Transition card** `StageTransitionCard`: shown above the composer when `conversation.pendingTransition` is set:
   "מוכנים לעבור ל-Define?" (stage label from `he.stages`), the companion's one-line `reason`, buttons **confirm** and
   **not yet** (`confirmTransition` / `dismissTransition`). Pending state on the buttons, an inline error with retry, a brief
   success note after confirming ("עברתם ל-...") that disappears by itself. Never blocks typing.
3. **Persona chip** `PersonaChip` (small, read-only): when `conversation.artifacts.persona` exists, a chip near the stage
   bar ("הפרסונה נשמרה") that opens a small panel with the saved text (`dir="auto"`, long text scrolls). Not an artifacts
   panel; just a way to see that saving worked. Out of scope: editing, other artifact types.
4. The home `ContinueCard` and the sidebar already read `stage`; just make sure nothing there breaks with the new fields.

## Decisions made by the Team Lead (also listed in the final report)

1. Stage ids keep hyphens in code and Firestore; prompt files use underscores.
2. The pending suggestion is stored on the conversation (so the card survives reload); confirming and going back use a new
   `POST /api/stage` because the client may not write stage fields.
3. Going back resets `questionsAnsweredInStage` and `messagesInStage` to 0, trims `completedStages` to the stages before the
   target, keeps artifacts.
4. Server minimum to leave Empathy = 2 answered questions (spec Step 4); the Empathy prompt asks for 3 before the companion
   suggests it (spec Step 5).
5. Tool calls are applied only on completed turns, in the same transaction as the reply.
6. A small read-only persona chip is added so the saved persona is visible; it is not an artifacts panel.
