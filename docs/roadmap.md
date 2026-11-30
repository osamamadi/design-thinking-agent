# Roadmap: all remaining phases

Status: **approved on 2026-11-30 with four changes** (with [tools.md](tools.md) and [prompt-changes.md](prompt-changes.md)).

## The four changes

1. **Wireframes are a JSON spec, not HTML or code.** Our own React renderer draws it (low detail, RTL, 375px, light and
   dark). The server validates it. Team members can edit labels and the order of components. `guardrails.md` stays as
   it is. The renderer is built now, alongside Phase 5, with sample specs ([wireframe-contract.md](wireframe-contract.md));
   saving it and the companion tool arrive in Phase 10.
2. **Text checks never reject.** A problem statement that names a solution, or vague test feedback, is saved with a soft
   warning; the companion asks a Socratic question about it; each warning is logged (Phases 8 and 11).
3. **Browser mock mode (Phase 6).** `LLM_PROVIDER=mock` gives scripted replies with tool calls for every stage. Development
   only; the app refuses to start with it in production. A `/dev` page picks the scenario for each stage. Each later
   stage phase adds its scripts.
4. **Screenshots of `/dev/redesign`** (light and dark, 375px): shown on 2026-11-30 and **the look was approved** for
   Phase 7.

## Rules for every phase

- **No phase waits for a real AI check.** The old step E is replaced by tests with a mock LLM (a scripted model that
  runs only in tests). Each phase is marked **"live check deferred"** and adds its cases to `docs/LIVE_CHECKS.md`.
- **Real Gemini calls while building: none planned.**
- **What mock tests prove:** the server's rules, tool validation, stage gating, saved data and prompt assembly.
  **What they do not prove:** how a real model asks questions, picks tools or writes Hebrew.
- **Screens** are checked in a real browser on `/dev` pages with made-up data. Parts that need Google sign-in are
  checked if you are available to sign in. Otherwise they are listed as not tested; the work does not wait.
- **Each phase** has its own branch, built on the previous one, with its contract in `docs/`. Merging into `master`,
  pushing and deploying (including Firestore rules) wait for your approval. Later phases continue without that merge.
- **Done** always includes: typecheck, lint, tests, build and mock tests pass; new screens work in Hebrew RTL, at
  375px, light and dark, with loading, empty and error states; the lecturer's team view shows the new saved data.

## Phases

### Phase 5: Customer brief (approved, with your changes) — FULL QA
Done when:
- Any member can write and edit the brief with no AI calls. All members and the admin see it.
- **Save conflict:** the refused user sees the teammate's saved version next to their own unsaved text and can merge.
- **Size:** a full-size Hebrew brief has been counted locally with an OpenAI tokenizer. If it is well over 1,500
  tokens, the 4,000-character limit is lowered and you are told the new number. The tokenizer is installed in a
  temporary folder, not added to the project. This counts OpenAI tokens only; Gemini's count can differ.
- **Versions:** every save gets a version id; every message and stage transition records the version in use (or none).
- **Empathy exit:** when the brief is the reason the team can leave Empathy, the companion is told to ask once how
  they got a quote or finding. It never blocks.
- **Access:** the brief lives in its own server-only collection (`briefs/{projectId}` and its versions). Members read
  it through the server, not directly. The project document holds only the current version id, so teammates'
  screens still update. Emulator tests show that a browser client, member or not, cannot read or write it.
  (Uses the installed Firebase SDK and Java; no new library. This replaces the storage in the earlier plan.)
- **Existing data:** teams and sessions without a brief keep working and show "not based on real data" (tested).
- **Contact details:** emails and phone numbers are removed, and a Hebrew message on screen says so.
- Exports include version ids and counts, never brief text. `docs/LIVE_CHECKS.md` exists.

### Phase 6: AI provider layer and tool registry — FULL QA
Done when:
- One interface covers chat, streaming and tool calls, with adapters for Gemini and OpenAI and a mock for tests.
- `LLM_PROVIDER=gemini|openai` plus that provider's key and model variables is all it takes to switch.
- `LLM_PROVIDER=mock` works in development only, with a `/dev` page to pick a scenario for each stage. A production
  build or server with it set fails to start (tested). Mock replies are marked and left out of research exports,
  because local development writes to the real Firebase project.
- Every tool is defined once in neutral JSON Schema and converted by each adapter.
- The model receives only the current stage's tools, and the server rejects any other tool.
- The single `update_artifact` tool is replaced by one tool per kind of saved item (existing kinds only). Old saved
  data still loads.
- The same mock test suite passes through both adapters' conversion code. The 429 safety stop works for both.
- `CLAUDE.md` describes the new setup.
- **Not proven:** the OpenAI adapter has never called OpenAI. That is a live check.

### Phase 7: New design on the real screens — SMOKE check, FULL for any form that changes
Done when the look in `/dev/redesign` is on the real sign-in flow, rooms, chat, brief and admin screens, with no
change in behaviour. It comes before the new stage screens so they are built only once.

### Phase 8: Empathy and Define — FULL QA
Done when the empathy map, stakeholders, user context and user journey, and the value map, can be saved through
tools and appear in the panel with "assumption" or "linked to data" labels; both stage prompts cover their Table 3
roles and push-backs.

### Phase 9: Ideate, divergent and convergent — FULL QA
Done when ideas can link to a value and to the idea they build on; the companion's challenges to rated ideas are
saved and labelled as its own; the innovation/complexity matrix and the desirability/feasibility/viability table
are drawn from the team's ratings; both prompts cover their roles.

### Phase 10: Prototype — FULL QA
Done when the team must save its screen description, test goal and success sign before any wireframe or simulation;
alternatives, notes and wireframe versions are saved; wireframe specs are validated by the server and drawn by our
renderer, and the team can edit labels and component order; simulated reactions are always labelled as simulations;
the stage has a real prompt and a rule for leaving it.

### Phase 11: Test — FULL QA
Done when interview questions, real feedback, proposed changes and the team's decisions are saved; vague feedback is
saved with a soft warning, a follow-up question and a log entry; an accepted change can produce a new wireframe version; the companion can suggest returning to an earlier
stage and the team confirms; the stage has a real prompt.

### Phase 12: Cognitive forcing and research — FULL QA
Done when the companion's suggestions (ideas, challenges, simulations, changes) open only after the team says it
thought first; the new research events are logged (suggestion shown and used, own attempt, wireframe version,
rejected tool call); the team gets a summary and the end questionnaire; exports include them.
**Needed from you:** the paper's questionnaire file and the consent wording.

### Phase 13: Upload customer material (PDF and Word) — FULL QA
Done when a member can upload a file in Empathy (Table 3: uploading prior information about the context), see the
extracted text, choose what goes into the brief within its size limit, and the original file is not kept; contact
details are removed and the user is told. No AI summary is required.
**I will ask first:** this probably needs new libraries.

### Phase 14: Polish and readiness — FULL QA for fixes, SMOKE for the rest
Done when the old known bugs are rechecked and fixed, a keyboard and 375px pass covers all screens, the README is
current and `docs/LIVE_CHECKS.md` is complete.

### Phase 15: Go live with OpenAI (needs the paid key)
Done when the live checks pass stage by stage, prompts are tuned, the 20 planned scenarios and a load test have run,
a spending limit is set, OpenAI's data terms and the consent text are reviewed, and a pilot is complete.

## Timeline

```text
5 Brief → 6 Provider + tools → 7 Design → 8 Empathy/Define → 9 Ideate → 10 Prototype → 11 Test
        → 12 Research → 13 Upload → 14 Polish ··· waits for the paid key ··· 15 Go live
```

Phases run one after another because they change the same shared types, tools and panel. Inside a phase:

```text
Contract ─┬─► developer (logic) ───► early logic QA ─┬─► merge ─► QA + fixes ─► mock tests, LIVE_CHECKS.md
          └─► ui-designer (screens) ─────────────────┘
```

The two agents work at the same time on separate files and both wait for the contract. Phase 6 is mostly logic, and
Phase 7 mostly screens.

## Also approved

1. The official `openai` package in Phase 6, version pinned.
2. The prompt edits in `prompt-changes.md` (Parts A to C), and edits to `define.md`, `ideate_divergent.md`,
   `ideate_convergent.md`, `prototype.md` and `test.md` in their phases; their full text goes in each phase report.
3. Wireframes (as JSON specs, change 1).
4. The new design as Phase 7, after the screenshots.
5. Editing `CLAUDE.md` in Phase 6.
