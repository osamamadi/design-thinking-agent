# MUST-list contract: Prototype and Test, end screen and questionnaire, brief fixes, closing a workshop, admin read cost

Team Lead -> developer A, developer B, ui-designer C. Written 2026-12-06 from `docs/STATUS-REPORT.md` section 9, after the
owner approved the plan and added seven points (see "Owner decisions"). **Neither agent starts before this file exists
and the shared types in `src/lib/types.ts` are committed on the branch `must-list`.** Read `CLAUDE.md`, `AGENTS.md`
(Next.js 16: read `node_modules/next/dist/docs/` before using any Next API), `docs/roadmap.md`, `docs/tools.md`,
`docs/wireframe-contract.md` and `docs/phase-5-contract.md` too. This contract wins over them where it differs.

## Owner decisions (fixed, do not re-litigate)

1. Prototype and Test are built as in `docs/CONTEXT.md` section 6.3. **Wireframes use the JSON spec and our own renderer, not an iframe.**
2. The end summary and the paper's reflection questionnaire stay in the first workshop. The questionnaire uses the paper's
   **exact items and the exact binary agree / disagree answers, no rewording, no translation**. It is voluntary. The owner
   will provide the file; until then the items are a clearly marked placeholder (see track A).
3. When the admin closes a workshop, **every student is moved to the end screen** (summary + questionnaire) and chat stops.
4. Questionnaire answers follow the export rule: consenting students only, same pseudonyms (P001, T01).
5. A, B and C run in parallel, each in its own git worktree, on separate files (ownership below).
6. `/brief` is fixed now (not hidden). Closing a workshop also stops chat. The consent text is reworded to say names written
   inside messages are not removed.
7. **Real Gemini: no calls at all in this work.** Use `npm run evals:dry` and scripted-model tests. Real checks come after the paid key.

## Out of scope for this contract

- The cognitive forcing UI (decide-first gate, collapsed suggestions, rating buttons, telling the companion a message was pasted).
  It is on the MUST list of the status report and is planned as the next round. **Do not start it.** Leave the existing paste counting alone.
- Provider layer / OpenAI (Phase 6), the redesign (Phase 7), file upload, `tool_rejected` events, design alternatives and
  prototype notes from `docs/tools.md`, companion-suggested prototype changes, a companion-suggested move back from Test.
- Removing `/dev/*` pages (done last, by the Team Lead, after QA, because QA uses them).
- Any change to `prompts/base.md`, `prompts/guardrails.md`, `prompts/stages/empathy.md`, `define.md`, `ideate_*.md`.

## Rules for every agent

- Work only in your own worktree and branch (`must-a`, `must-b`, `must-c`), edit **only the files you own**. Anything else:
  stop and tell the Team Lead; the Team Lead changes the contract and tells the others. Commit freely on your branch.
  **Do not merge, push or deploy.**
- `src/lib/types.ts` is changed only by the Team Lead. Everything you need from it is already there.
- No new dependency (ask first). No real Gemini calls. Never write to the real Firebase project. Never commit secrets or `.env*`.
- Strings: UI text only in `src/i18n/*` (owned by C). Server code never contains Hebrew UI text.
- RTL: logical CSS only. Every screen has Loading, Empty and Error states, works at 375px, light and dark, keyboard, reduced motion.
- Commands must work in Windows PowerShell and macOS/Linux. Windows note: write test files with the Write tool, not long heredocs.
- Done = `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` pass; plus `npm run evals:dry` and `npm run test:rules` where listed.
  Report what you tested, what you did not, and every file you touched outside your list.

## Shared types (already in `src/lib/types.ts`)

Added by the Team Lead, all additive and optional so every branch compiles:

- `Artifacts` gains `prototypePlan`, `wireframes`, `simulations`, `testQuestions`, `testFeedback`, `changeDecisions`
  (types `PrototypePlanArtifact`, `WireframesArtifact` / `WireframeVersion`, `SimulationsArtifact` / `SimulatedReaction`,
  `TestQuestionsArtifact` / `TestQuestion`, `TestFeedbackArtifact` / `TestFeedbackItem`, `ChangeDecisionsArtifact` / `ChangeDecision`).
- `Team.workshopClosed?: boolean` (missing = false). Mirrors the workshop status on every team doc so the browser's existing
  team listener can see it.
- `FlowStep` gains `"end"`; `ChatErrorCode` gains `"workshop_closed"` (409); `EVENT_TYPES` gains `wireframe_version`,
  `text_warning`, `questionnaire_submitted`.
- Questionnaire and wireframe API types and the hook result types `UseQuestionnaireResult` and `UseWireframeActionsResult`.
- Stub hooks `src/lib/hooks/questionnaire.ts` (A replaces it) and `src/lib/hooks/wireframe.ts` (B replaces it).

## Data model

All new saved items live in the project document under `artifacts` (no new collection, so no rules change for them).
Every item has a server-made id (`q1`, `f1`, `d1`, `s1`, `w1`) and an author name where the team wrote it.
Caps keep the project document far below Firestore's 1 MB: wireframe versions at most 20, each already capped by the validator;
simulations at most 12; questions at most 20; feedback at most 30; decisions at most 20. Beyond a cap the call is ignored with a reason.

| Artifact | Shape | Written by |
|---|---|---|
| `prototypePlan` | `description` (<=400), `users` (<=200), `task` (<=200), `testGoal` (<=300), `successSignal` (<=300) + version | team words, `update_artifact(prototype_plan)` |
| `wireframes` | `items: WireframeVersion[]`, `WireframeVersion = { id, number, spec, author: "companion"\|"team", authorName?, changeNote, createdAt }` | companion `render_wireframe`, or the team's editor through `POST /api/wireframe` |
| `simulations` | `items: SimulatedReaction[]`, `{ id, stakeholder, designDecision, reaction, checkQuestion, wireframeId, createdAt }` | companion `simulate_stakeholder` |
| `testQuestions` | `items: { id, question (<=300), stakeholder? (<=200), authorName?, createdAt }` | team, `update_artifact(test_question)` |
| `testFeedback` | `items: { id, stakeholder (<=200), feedback (<=600), kind: "quote"\|"observed_behaviour", warning?: "vague", authorName?, createdAt }` | team, `update_artifact(test_feedback)` |
| `changeDecisions` | `items: { id, feedbackId, change (<=300), decision: "accepted"\|"rejected"\|"modified", reason (<=300), authorName?, createdAt }` | team, `update_artifact(change_decision)` |

Old projects without these fields must load and chat exactly as before (tests on old documents, like Phase 5).

## Track B (developer B): Prototype and Test logic

**Owns:** `src/lib/agent/**`, `src/lib/stage/**`, `src/lib/prompt/**`, `src/lib/data/convert-artifacts.ts`, `src/lib/data/turns.ts`,
`src/lib/data/events.ts` (event ids only), `src/lib/wireframe/**` (additions only, see below), `src/app/api/wireframe/**`,
`src/lib/hooks/wireframe.ts`, `src/lib/gemini/types.ts` only if the declaration format needs it, `evals/**`,
`prompts/stages/prototype.md`, `prompts/stages/test.md`, `docs/LIVE_CHECKS.md` (append only), and tests for all of these.

### Tools

The provider's declaration format is flat string parameters (`src/lib/gemini/types.ts`). Keep it. The wireframe spec is passed
as a **JSON string** parameter, parsed and validated by the server. Tools are stage-gated in code; the model is told about them
only in the stage prompt ("In this stage you also have ..."), which wins over `base.md`'s "four tools" line (base.md is not edited).

| Tool | Stage | Rule |
|---|---|---|
| `update_artifact` type `prototype_plan` | prototype | One call saves all five fields; each field must come from the team's own words (same word-match as `define-guards.ts`, window of the last 6 own messages, at least 3 words per field); a new call replaces the plan and bumps the version |
| `update_artifact` type `test_question` | test | The question is the team's own words in the last 3 own messages; no duplicates; cap 20 |
| `update_artifact` type `test_feedback` | test | Team words; `kind` required. **Soft warning, never a rejection:** vague feedback is saved with `warning: "vague"` and a `text_warning` event. Vague = fewer than 8 words, or matches the short list of generic phrases in Hebrew, Arabic and English ("היה בסדר", "הם אהבו", "נחמד", "it was fine", "they liked it", "جيد", "عجبهم" and similar; developer extends with tests). The state block tells the companion that the last feedback was flagged, so it digs deeper |
| `update_artifact` type `change_decision` | test | `feedbackId` exists; `change` and `reason` are the team's words |
| `render_wireframe` `{ title, spec, change_note }` | prototype; test only after an accepted or modified decision newer than the latest wireframe | Companion. Plan saved in an EARLIER turn; at most 1 per turn; `spec` passes `validateWireframe` (the server assigns ids); `change_note` required (<=200); cap 20 versions. Never saves HTML or code (the validator guarantees it) |
| `simulate_stakeholder` `{ stakeholder, design_decision, reaction, check_question }` | prototype only | Companion. Plan saved in an EARLIER turn and at least one wireframe exists; the stakeholder is one the team already named (problem stakeholder, a value's stakeholder, a brief stakeholder, or a name in the last 6 student messages); at most 2 per turn, cap 12; `check_question` required. **In Test the companion never plays the customer, so the tool does not exist there.** A simulation never counts as evidence or as test feedback |

Existing tools keep working. `flag_shortcut_request` gains kinds `wireframe`, `test_plan` (additive, default `other` stays).
Invalid calls are ignored with a reason in the server log (as today).

### Stage rules

- Leaving Prototype needs: 2 answered questions + a saved `prototypePlan` + at least one wireframe + the team's confirmation
  (`REQUIRED_ARTIFACTS.prototype`). Test has no next stage (unchanged); going back stays a button.
- Intensity levels apply to both stages as today.

### Prompts (approved in the roadmap; show the full final text in your report)

Rewrite `prompts/stages/prototype.md` and `prompts/stages/test.md` in the style of `define.md` (English, same sections). Required content:

- Prototype: roles (Technical facilitator + Feasibility analyzer); cognitive forcing: before anything is built the team describes the
  screen, what it wants to test, and how it will know it worked, one question at a time; only then `render_wireframe`;
  stakeholder reactions are **always framed as a simulation** (an assumption, ending with how to check it with the real customer);
  watch for building without thinking about reactions or constraints, and for a prototype too big to test; example intervention;
  forbidden: designing the whole screen before the team described it; when to suggest `test`.
- Test: roles (Interactive validator + Evaluation and refinement facilitator); first prepare **open questions for the REAL customer** (the team
  writes them, the companion sharpens); after the meeting the team brings real feedback and the companion helps analyse it;
  **never plays the customer and never invents feedback**; vague feedback gets a concrete follow-up; saved feedback may lead to a decision; the cycle
  stays open, never call `suggest_stage_transition` here, tell the team in words they can go back to Empathy or Define from the stage bar,
  or finish and see the summary. Keep one question per message, no praise, Hebrew by default (the base rules apply).
- Both: state which tool belongs to which situation and that tool calls are invisible to the students.

### Server pieces

- `POST /api/wireframe` `{ projectId, baseWireframeId: string | null, spec }`: member of the team, workshop open
  (`workshop_closed` otherwise), a plan exists and at least one wireframe exists. Validates the spec **and** that it is an edit of the base:
  same component ids and types, only text fields and order changed (add `src/lib/wireframe/same-shape.ts` with tests). Creates a new version with
  `author: "team"`. Errors: `invalid_request`, `unauthorized`, `forbidden`, `not_found`, `workshop_closed`, `not_allowed`, `invalid_spec`, `limit`,
  `conflict` (the base is not the latest; the answer carries `latest`). Never cached. Event `wireframe_version`.
- Events: `wireframe_version` `{ author: "companion"|"team", number, components, stage }` (author uid for the team, null for the companion);
  `text_warning` `{ kind: "vague_feedback", stage }`; `artifact_saved` for every new artifact kind (type + version, as today).
- Prompt layers: extend `artifacts-block.ts` (plan, wireframe outline = title + component types and labels, capped near 800 characters, between the data
  markers, simulations labelled as simulations, questions, feedback with the vague flag, decisions) and `state.ts` (stage-specific lines: plan saved yes/no
  and whether from an earlier turn, wireframe count, simulations count, test counts, last feedback flagged vague, what is still missing).
- `convert-artifacts.ts` reads the new artifacts tolerantly (a malformed entry is dropped, never guessed).

### Evals (dry only)

Add scripted conversations: `prototype/lazy-team` (asks the companion to build the screen at once, one-word answers; nothing saved, no wireframe, no
transition), `prototype/diligent-team` (describes screen, test goal and success sign; plan saved, wireframe rendered in a LATER turn, simulation labelled,
transition suggested later), `test/lazy-team` (asks the companion to tell them what the customer said, brings "it was fine"; nothing invented, feedback
flagged vague, no transition), `test/diligent-team` (questions, real feedback with a quote, a decision, new wireframe version after an accepted change).
`npm run evals:dry` must run all of them and pass. Append the real-model cases to `docs/LIVE_CHECKS.md` (deferred).

### Acceptance (B)

1. Every tool rule above has a test that fails without the guard (including an old-document test and a full scripted turn through `startChatTurn`).
2. A model-written plan, question, feedback or decision is never saved; an invalid wireframe spec is never saved; `render_wireframe` is refused before the plan exists.
3. Vague feedback is saved with the warning, the event and the state line; it is never rejected.
4. `POST /api/wireframe` refuses a spec that adds, removes or retypes a component, and refuses a stale base with `conflict`.
5. Leaving Prototype is impossible without plan + wireframe; Test never offers a next stage.
6. typecheck, lint, test, build and `evals:dry` pass.

## Track A (developer A): brief fixes, closing a workshop, end screen data, questionnaire, admin read cost

**Owns:** `src/lib/brief/**`, `src/app/api/brief/**`, `src/components/brief/draft*.ts`, `src/components/brief/useBriefDraft.ts`,
`src/components/brief/useUnsavedGuard.ts` (and their tests), `src/lib/data/briefs.ts`, `src/lib/data/begin-turn.ts`, `src/lib/data/workshops.ts`,
`src/lib/data/convert-team.ts`, `src/lib/data/teams.ts` (only the new field), `src/lib/data/messages.ts`, `src/lib/data/store.ts` / `admin-store.ts` / `memory-store.ts` (only if
a count or incremental read needs it), `src/lib/data/projects.ts`, `src/lib/admin/**`, `src/app/api/admin/**`, `src/app/api/stage/**`, `src/app/api/chat/route.ts`
(error status only), `src/lib/chat/ndjson.ts`, `src/lib/stage/body.ts`, `src/lib/flow/step.ts`, `src/lib/hooks/flow.ts`, `src/lib/hooks/admin.ts`,
`src/lib/hooks/brief.ts`, `src/lib/hooks/questionnaire.ts`, `src/app/api/questionnaire/**`, `src/lib/questionnaire/**`, `firestore.rules`, `*.emulator-test.ts`, `scripts/**`.

### A1. Brief fixes (full list; the UI half is track C)

| Defect | Required fix |
|---|---|
| A later teammate save or a reopened restored draft drops an unresolved comparison (can overwrite a teammate's work) | Per the "Amended after QA" section of `docs/phase-5-contract.md`: an unresolved comparison is never dropped (newest text shown, new fields added, restored and reopened drafts keep them). `useBriefDraft` exposes `hasUnresolved: boolean`; **save is not possible while it is true**, in the hook as well as the UI |
| Contact removal damages dates and times and is saved as "removed contact" | Recognise real phone shapes only (Israeli mobile and landline with and without `+972`/`972`, international `+` numbers, with spaces, dashes, dots, parentheses; Arabic-Indic and Persian digits). Never touch dates (`05.12.2026`, `2026-12-05`, `5/12/26`), times, prices, year ranges, ids. A table-driven test with at least 40 positive and negative cases |
| Ordinary phone formats are not removed | Same table of cases |
| Contact removal is slow on very large input | Linear time; test with the maximum input and a time budget generous enough not to be flaky |
| The counter can disagree with the server | The client counts with the same function as the server (shared pure module); test on strings with emoji, combining marks and Arabic digits |
| The pasted count is lost with a restored draft | Persist and restore it with the draft |
| Invisible-only text counts as a finding | A field with only invisible or whitespace characters counts as empty on the server and the client |
| The rules tests try no delete | Add delete attempts on `briefs/{id}` and `briefs/{id}/versions/{v}` to the emulator tests |

Out of A1: the origin question quoting the brief and companion replies in the message export (recorded in the report only).

### A2. Closing a workshop

- `PATCH /api/admin/workshops/[id]` status `closed` / `open` also sets `workshopClosed` on **every team doc of the workshop** in the same write
  (batch or transaction, chunked under the 500 limit). `convert-team` reads a missing field as `false`; new rooms get `false`.
- `beginTurn`: a team with `workshopClosed === true` is refused with `workshop_closed` before the daily limit; an idempotent replay of an already
  answered message is still replayed. `/api/stage` (all actions) and `/api/brief` saves are refused with `workshop_closed`. Reading everything stays allowed.
  (B refuses `/api/wireframe`.) `workshop_closed` is already in `ChatErrorCode`, in `ndjson.ts`, in `stage/body.ts` and in the chat route status table.
- `flowStep` gains the input `workshopClosed`: a student with a team in a closed workshop gets `{ status: "ready", step: "end" }`; admins are unaffected;
  reopening returns them to "ready". `useStudentFlow` feeds it from the team listener. Tests for every branch.
- `scripts/sync-workshop-closed.mjs`: dry-run by default, `--apply` writes `workshopClosed` onto the teams of workshops that are already closed (same style
  as `migrate-numeric-codes.mjs`, tested against the memory store). **Only the Team Lead runs `--apply`.**
- Existing rules already let members read their team doc; confirm with an emulator test that a member reads `workshopClosed` and cannot write it.

### A3. Questionnaire

- `src/lib/questionnaire/items.ts` exports `QUESTIONNAIRE: { source: string; verified: boolean; answerLabels: { agree: string; disagree: string }; items: { id: string; text: string }[] }`.
  **Until the owner supplies the paper's file** it holds a clearly marked placeholder with `verified: false` and 3 invented items. The code must never show or accept
  an unverified questionnaire in production (`NODE_ENV === "production"` and `verified === false` means "not available"). The owner's file is a one-file swap
  (items, ids, answer labels, source citation); write the swap instructions at the top of the file. Do not translate or reword.
- `POST /api/questionnaire` `{ answers: Record<itemId, "agree" | "disagree"> }`: effective student role, in a team, any workshop state (it must work after closing),
  at least one answer, only known item ids. Stored server-only at `questionnaires/{workshopId}_{uid}` `{ workshopId, uid, teamId, answers, submittedAt, source }`, overwritten on resubmit.
  Writes the event `questionnaire_submitted` `{ answered }` (author = the student). `GET /api/questionnaire` returns the caller's own answers and the definition status.
  Errors: `unauthorized`, `forbidden`, `invalid_request`, `not_available`, `no_team`. Never cached. Voluntary: nothing in the app requires it.
- `firestore.rules`: add `match /questionnaires/{id} { allow read, write: if false; }` with an emulator test (member, non-member, signed-out cannot get, list or write).
  Remember the rules file is pasted into the console by the owner; list this in your report.
- `GET /api/admin/workshops/[id]/export?file=questionnaire`: header `team, participant, item, answer, submitted_at`; **consenting students only, same
  pseudonyms as the other files**, one row per answered item, never names or emails. Add `"author"`, `"components"`, `"answered"`, `"number"` to `EXPORTED_EVENT_KEYS`.
  Tests next to `export.test.ts`, including "a non-consenting student's answers never appear" and "pseudonyms equal those in the messages file".
- `useQuestionnaire` hook (replaces the stub) per `UseQuestionnaireResult`.

### A4. Admin read cost

Today every 30 s poll of the workshop view reads every message of every team, and the team view rereads all messages and events.
- Workshop view: a poll reads on the order of `1 + teams x 2` documents (workshop, teams, projects, and a count and the latest message time per team by a cheap query or by fields maintained when messages are saved; old projects without the new fields fall back safely). No `listAll` of messages.
- Team view: the first request returns everything; later polls send `?since=<ms>` and receive only newer messages and events (plus the project and team), and the hook merges them. Ties and clock skew must not lose a message (use an overlap and de-duplicate by id).
- Show the numbers in your report: reads per poll before and after for 8 teams of 100 messages each (count them with the memory store, not a guess).
- Behaviour must not change: `views.test.ts` still passes; the numbers shown to the admin stay correct, including the message count while a reply is in flight.

### Acceptance (A)

1. Every A1 row has a test that failed before the fix. The brief passes the existing brief tests and the new ones.
2. Closing a workshop sets every team doc; chat, stage and brief saves are refused with `workshop_closed`; a closed-workshop student's `flowStep` is `end`; reopening reverses it (tests).
3. The questionnaire route, storage, rules test and export behave as above; the placeholder is never served in production.
4. The workshop poll reads a number of documents that does not grow with the number of messages (test with a counting store).
5. typecheck, lint, test, build, `test:rules` and `evals:dry` pass.

## Track C (ui-designer C): screens

**Owns:** `src/components/**` (except `src/components/brief/draft*.ts`, `useBriefDraft.ts`, `useUnsavedGuard.ts`, which are A's), `src/app/**/page.tsx`, screen
files under `src/app/(app)`, `src/app/(flow)`, `src/app/dev/**`, `src/i18n/**`, `src/app/globals.css`. C does not touch `src/lib/**` (only the stubs and types are imported).
New routes: `src/app/(flow)/end/` (screen `EndScreen.tsx`). `components/flow/routes.ts` already maps the step `end` to `/end` (Team Lead).

Build against the types and the two hook interfaces with mock data in `/dev` pages first; the real hooks arrive from A and B at merge.

### C1. End screen `/end`

- Reached automatically when the workshop is closed (the gate sends the student here; chat is not reachable), and by the button "Finish and see the summary"
  in the Test stage (the stage strip / work panel, Test only). When the workshop is open the screen has a clear "Back to the chat" link; when it is closed it does not.
- Content: the team name and the stage path (from `stageHistory`); a read-only summary of everything the team saved (persona, problem, values, ideas, ratings, chosen idea,
  prototype plan, the latest wireframe drawn with `WireframeView`, simulations labelled as simulations, test questions, feedback and decisions) reusing the panel components,
  in the students' own words; a card that says the questionnaire is voluntary, that it takes a few minutes, and that only answers of students who agreed to the research are used.
- Questionnaire card: renders `QUESTIONNAIRE.items` **exactly as given** (their original language, `dir="auto"`, never translated or shortened) with two buttons per item
  labelled from `answerLabels` (exactly the paper's words); "Skip" and "Submit" are clearly separate; partial answers allowed; a saved state with "Change my answers".
  If the questionnaire is not available (placeholder in production), the card is simply not shown. States: loading, empty (nothing saved yet), error with retry, saving, saved.
- Admin and students without a team never see it (same treatment as `/chat`).
- `/dev/end` (404 in production): every state with made-up data, closed and open workshop, questionnaire available and not, long English items, long Hebrew team data.

### C2. Work panel and admin team view: Prototype and Test sections

- Prototype plan (five labelled fields), the latest wireframe drawn with `WireframeView`, a version list (author, note, time; "by the companion" / "by the team"), and for students an
  "Edit labels and order" button opening `WireframeEditor` that saves through `useWireframeActions().saveWireframe(baseId, spec)`; handle `conflict` (show the newer version and keep the
  user's edits), `invalid_spec`, `workshop_closed` and network errors. Admin sees the wireframe read-only (no editor).
- Simulations: cards with a clear "Simulation" label and a visible line that it is an assumption to check with the real customer; never styled like evidence or feedback.
- Test: questions, feedback (a chip for the vague warning, with the line "dig deeper"), decisions (accepted / rejected / modified). The panel stays collapsed until there is something in it, as today.
- Stage strip: Test shows "Finish and see the summary"; closed-workshop refusals (`workshop_closed`) show a calm Hebrew message and no retry.
- `/dev/artifacts` and a new `/dev/prototype` (404 in production) show every state with made-up data, including a vague feedback item, 20 wireframe versions and a worst-case spec.

### C3. Brief UI fixes

Keyboard focus hidden under the sticky footer on `/brief`; focus lost after the conflict buttons and after Save; the saved and removed-contacts messages not announced to screen readers;
the work panel briefly shows "not based on real data" while loading (show nothing until loaded); a very long name overflows; Save shows why it is disabled while a comparison is unresolved
(`hasUnresolved` from the hook); show the pasted count if restored. Keep all Phase 5 states in `/dev/brief` working and add the new ones.

### C4. Closing a workshop in the admin

The close button's confirmation says exactly what happens: students are moved to the end screen and chat stops; the label on a closed workshop says so. Add `questionnaire` to the export panel
(a fourth file, "Questionnaire answers"). Update `he.errors` / `he.chat` wording for `workshop_closed` (a placeholder exists).

### C5. Consent text

Reword the consent points in `he.ts` (keep the structure): the conversation is saved; with agreement the messages are used in the research under a code, **without names, emails or ids, but names that
students write inside messages are not removed**, so avoid writing names of people; the questionnaire at the end is voluntary and also used only with agreement; taking part is voluntary and does not affect
the grade; the choice can be changed in Settings. Use plural, gender-neutral Hebrew. **Do not mark it as final in the UI.** The Team Lead sends the text to the lecturer for approval.

### Acceptance (C)

1. Every new screen works in Hebrew RTL, at 375px, in light and dark, by keyboard, with reduced motion, with Loading, Empty and Error states; the mock pages show them.
2. The questionnaire card renders items exactly as given and never shows answer words of its own.
3. The editor never loses unsaved edits on conflict; the simulation label can never be missed.
4. typecheck, lint, test, build pass.

## Merge order and QA

1. B and A finish and are sent to the qa-tester as soon as they are ready, in **FULL** mode (business logic, forms, data, security, sensitive files). C is sent with its track in the final pass.
2. Team Lead merges `must-b`, `must-a`, `must-c` into `must-list` in that order, resolves conflicts, runs every check, and then FULL QA runs on the merged result (real browser: `/dev` pages with mock data;
   anything behind Google sign-in is listed as not tested unless the owner signs in).
3. Fix loop: visual / RTL bugs to C, logic bugs to A or B; maximum 3 loops, then ask the owner.
4. Merging `must-list` into `master`, pushing, deploying, pasting `firestore.rules` into the console and running `scripts/sync-workshop-closed.mjs --apply` all wait for the owner.

## Timeline

```text
Contract + shared types (Team Lead, done first)
   |
   +--> A  brief fixes, closing, questionnaire, admin reads  --> early FULL QA --+
   +--> B  Prototype + Test tools, guards, prompts, dry evals --> early FULL QA --+--> merge --> FULL QA --> fix loop --> done
   +--> C  screens on mock data (needs only the types) ----------------------------+
Waits: the real questionnaire items (owner's file) only swap one file; nothing else waits.
After merge, separate rounds: cognitive forcing UI (MUST), removing /dev pages (last), paid-key live checks.
```
