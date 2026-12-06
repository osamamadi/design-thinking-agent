# Status report: Design Thinking Agent

Written 2026-12-06 for a reviewer who knows the original goals but has not seen the work since early December.
Read-only review: no code was changed. The only file added is this one.

## How to read this report

Status words: **DONE**, **PARTIAL**, **NOT BUILT**, **CHANGED** (built differently than planned).

Evidence tags, strongest first. A DONE item always carries one, and "[C] code exists" is never enough to call
something finished without saying so.

| Tag     | Meaning                                                                                                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **[B]** | I checked it myself in a real browser today. Only the signed-out screens of the live site: I cannot sign in with Google.                                                                     |
| **[L]** | I checked it against a real service today (live HTTP probes, a read-only dry run against the real Firebase project).                                                                         |
| **[T]** | Covered by automated tests that I ran today. They use an in-memory store, the Firestore emulator or a scripted model. They never use the real Gemini or the real signed-in stack.            |
| **[Q]** | Real-browser QA recorded by an earlier agent session (screenshots in `.qa-screenshots/`, notes in `docs/`). Almost all of it ran on mock-data `/dev` pages. Not re-run by me.              |
| **[R]** | Stated in the repo docs (mostly `README.md`). Not re-verified by me.                                                                                                                         |
| **[C]** | The code exists and I read it. Nothing more is claimed.                                                                                                                                      |

## Headline truths (the bad ones first)

1. **The redesign is not on any real screen.** It exists only as mock pages under `/dev/redesign` (look approved 2026-11-30,
   applying it is "Phase 7"). The real login, rooms, chat and admin screens are still the Phase 1 look.
2. **Only 4 of the 6 stages are really built.** Empathy, Define, Ideate-divergent and Ideate-convergent have prompts, tools and server guards.
   Prototype and Test have **draft prompts of 16–18 lines, no tools, no saved output, no evals**. A team can leave Prototype after 2 answered questions.
3. **There is no end of the session.** No summary, no questionnaire, no way to close a project. Test is the last screen.
4. **The real model has barely been tested.** The only saved real-Gemini report (2026-11-26) is Define: one conversation passed (7 of 7 turns),
   one stopped at turn 4 because of the quota. Divergent, Convergent, Prototype and Test have never run against real Gemini, and there is no saved Empathy report.
   One real reply already broke the "no generic praise" rule and nothing in the evals checks that rule.
5. **The Phase 5 brief form is live on production with two serious known bugs** (it can overwrite a teammate's work, and it can damage dates).
   Nothing has been fixed since 2026-11-30.
6. **None of the "cognitive forcing in the UI" exists** except counting pasted text: no decide-first gate, no collapsed suggestions, no rating buttons.
7. **Only a free, tiny-quota Gemini key exists** (about 25 requests a day per CONTEXT.md, free tier lets Google train on the data). A 30-student workshop is not possible on it.
8. **Nobody has run a load test, a pilot, or a rehearsal with several real accounts.** The real Firebase project holds 3 workshops and 1 room [L].
9. **`CONTEXT.md` is not in the repo.** It lives in `C:\Users\Osama Madi\Downloads\CONTEXT.md`, dated 2026-11-26. No AI session inside the repo ever reads it, and it is out of date (section 10).
10. Nothing was committed after 2026-11-30 (0 commits since 2026-12-01 [L], working tree clean).

---

## 1. What changed since the joining rework and the redesign (in order)

1. **2026-11-26** `05be4db`: circuit breaker around Gemini (first 429 is never retried, 60 s of no calls), evals no longer re-send rate-limited turns. `31c76af`: rooms v1 (QR + 4-digit room codes), local only, then dropped.
2. **2026-11-27** `2aeee48`, `82b770f`: **rooms v2**, the joining rework. 6-digit workshop code, no QR, rooms locked by a creator-chosen password (scrypt hash in a server-only doc), per-student wrong-password and wrong-code throttle, empty rooms auto-deleted, admin can reset a password. Also the speech-bubble tab icon.
3. **2026-11-27** `6602b58`, `e5b7920`, `f178f1c`: the **redesign mocks** under `/dev/redesign` (join, rooms, chat, admin, icon), two rounds and one QA fix loop. Look only, fake data.
4. **2026-11-27** `6ec660d`, `d87e12c`: rooms update 2: admin skips the home page, room names unique per workshop, "new room / join a room" choice.
5. **2026-11-30** `f6c14ec`, `d1c7ebc`: roadmap (Phases 5–15), `docs/tools.md`, `docs/prompt-changes.md` approved with four changes; the redesign look approved.
6. **2026-11-30** `3fd3da2`, `f28b772`: **Phase 5, customer Project Brief** (logic and screens). Failed full QA, not fixed.
7. **2026-11-30** `a3592cc` and later: **JSON wireframe module** (validator, renderer, editor, `/dev/wireframe` only). First QA failed, fixes committed, second QA never run.
8. **2026-11-30** `a37de09`, `baac2bf`: tooling fixes (Tailwind scans only `src/`, `npm run test:rules` works on Windows).
9. **2026-11-30** `c3099b5`: everything merged into `master` and pushed "with known defects". Firestore rules for it were not deployed separately [R].

---

## 2. Student flow, as it works today

Overall evidence for the flow: the server side of every step has unit and route tests [T]. The recorded browser QA of the rooms screens ran on the
mock `/dev/flow` lab [Q]. There is **no record of a complete signed-in run through every step with several real accounts**; the real project has 3 workshops and 1 room [L].

| #   | Step                                                                | What the student sees                                                                                                                                                                                                                                                                                          | Status      | Evidence                                                                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Open `/join/<code>` or type the 6-digit code on `/join`             | Link: sent to sign-in, code kept through sign-in. Typed: a digits-only field, then the workshop name to confirm. Wrong codes are throttled (5 tries, then a 60 s lock that doubles, capped at 900 s).                                                                                                        | **DONE**    | [B] Live `/join/123456` signed out went to `/sign-in` and stored `dta.pendingJoin`; no overflow at 375 px. [T] `flow/pending-join.test.ts`, `flow/safe-path.test.ts`, `data/throttle.test.ts`, `data/codes.test.ts`. `src/components/flow/JoinWorkshopForm.tsx`, `JoinLinkView.tsx`.                                           |
| 2   | Google sign-in                                                      | Login card, "Continue with Google", light/dark toggle, Hebrew RTL.                                                                                                                                                                                                                                             | **DONE**    | [B] Live `/sign-in`: `dir=rtl`, `lang=he`, 16 px body, no horizontal scroll at 375 px and 1024 px. I did not click through Google. Role comes from `ADMIN_EMAILS` on the server [T] `auth/auth.test.ts`.                                                                                                                        |
| 3   | Onboarding slider (first time only)                                 | A short slider about the companion and the six stages.                                                                                                                                                                                                                                                         | **DONE**    | [C] `src/components/onboarding/`. Phase 1 full QA (2026-11-24) failed overall and listed bugs, none about onboarding specifically; no later check recorded.                                                                                                                                                                      |
| 4   | Research consent                                                    | Agree / decline, both continue. Changeable in Settings.                                                                                                                                                                                                                                                        | **PARTIAL** | [T] `flow/flow.test.ts`; code `ConsentCard.tsx`, `/api/consent`, `settings/ConsentControl.tsx`. **The wording is a draft nobody has approved** (`src/i18n/he.ts` line 125), and it promises "no name and no identifying details" while names typed inside messages are NOT removed from the export (section 5).                  |
| 5   | Join workshop                                                       | Confirms the workshop, then goes to the rooms step. Closed workshop: cannot join.                                                                                                                                                                                                                              | **DONE**    | [T] `data/workshops-teams.test.ts`, `flow/rooms-flow.test.ts`.                                                                                                                                                                                                                                                                   |
| 6   | Room list, new room, enter password                                 | First a choice (new room / join a room). List shows name, members' first names, x/4, refreshed every 15 s only while the tab is visible. New room: name (unique per workshop) and a chosen password (4–64 characters) with the "do not use a personal password" hint. Joining: password; 5 wrong tries lock it. | **DONE**    | [T] `data/teams-join.test.ts`, `data/password.test.ts` (scrypt), `flow/password-leak.test.ts` (no hash or password in any response), `flow/rooms-routes.test.ts`. [Q] mock screens at 1280 and 375 px, 2026-11-27. [R]+[L] the migration to this model is applied (section 7). Never exercised with real multi-account teams. |
| 6a  | Leave a room, change the password                                   | From the team header. A room left empty with no messages is deleted with its project and events.                                                                                                                                                                                                              | **DONE**    | [T] `data/team-membership.test.ts` (auto-delete cases). [Q] `m375-team-pw-saved.png`.                                                                                                                                                                                                                                            |
| 7   | Team chat                                                           | One shared chat for 2–4 members, replies streamed, composer disabled for everyone while the companion answers, 4000-character limit, retry on failure, stop button, "companion is busy" after a 429, 50 replies per team per day.                                                                              | **DONE**    | [T] `chat/turn*.test.ts`, `chat/merge.test.ts`, `gemini/breaker.test.ts`. [C] `src/components/chat/`. Not seen by me in a browser (needs sign-in). Quality of the replies is a separate question (section 4).                                                                                                                   |
| 8   | Stages                                                              | A six-circle stage strip, a confirm card ("ready for Define?") with "not yet", a back control to any earlier stage, XP and badges.                                                                                                                                                                              | **PARTIAL** | [T] `stage/stage.test.ts`, `data/stage-actions.test.ts`. Stages 1–4 work end to end in tests. Stages 5 and 6 have no saved work and no rules for leaving them (section 4).                                                                                                                                                       |
| 8a  | "העבודה שלנו" panel                                                 | Read-only panel: persona, problem, values, ideas board, 2x2 matrix and DFV table, chosen idea, a brief section. Bottom sheet on phones. **No wireframes, no test notes.**                                                                                                                                       | **PARTIAL** | [Q] smoke QA of `/dev/artifacts` 2026-11-25: PASS, no defects (not checked: Tab cycling, reduced motion, real data, screen reader). [T] `artifacts/logic.test.ts`.                                                                                                                                                              |
| 8b  | Project brief form `/brief`                                         | A form about the real customer, linked from the chat.                                                                                                                                                                                                                                                          | **PARTIAL** | [R] Failed full QA, **not fixed** (section 9). Live on production: `/api/brief` answers 401 [L].                                                                                                                                                                                                                                 |
| 9   | End: summary and questionnaire                                      | Nothing. Test is the last stage; there is no "finish" action.                                                                                                                                                                                                                                                  | **NOT BUILT** | No route, component or string for it. Needs the paper's questionnaire file (roadmap Phase 12).                                                                                                                                                                                                                                  |

---

## 3. Admin (lecturer) flow, as it works today

Admin routes answer 404 to non-admins and 401 without a token [L] (`/api/admin/workshops` → 401 on the live site).
All admin screens are Phase 1 styling, not the redesign.

| #   | Step                                         | Status         | Evidence                                                                                                                                                                                                                                                          |
| --- | -------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Create a workshop (name 1–80 characters)     | **DONE**       | [T] `data/workshops-teams.test.ts`, `admin/client.test.ts`. [C] `components/admin/CreateWorkshop.tsx`. A unique 6-digit code is made on the server.                                                                                                              |
| 2   | Projector view: big code plus `/join/<code>` | **DONE**       | [Q] `admin-workshop-1280.png`, `m375-admin-workshop.png` (mock). [C] `JoinPanel.tsx`: each shown once, copy buttons, full-screen. No QR by design.                                                                                                               |
| 3   | Workshop view                                | **PARTIAL**    | Shows per room: members, stage, message count, shortcut-request count, last activity, persona yes/no, password set. Polls every 30 s while visible. [T] `admin/views.test.ts`. **Each poll reads every message of every team**, a Firestore read-cost problem (section 8). |
| 3a  | Move or remove a student (confirm inline)    | **DONE**       | [T] `data/team-membership.test.ts` (4-member limit, auto-delete of the room left behind). [Q] `admin-move-1280.png`, `admin-remove-1280.png` (mock).                                                                                                              |
| 3b  | Set or reset a room password                 | **DONE**       | Typed or generated in the browser, shown once. [T] `admin/generate-password.test.ts`, `flow/password-leak.test.ts`. [Q] `admin-reset-*.png` (mock). Passwords can never be read, only reset.                                                                       |
| 4   | Team view                                    | **DONE**       | Full conversation with authors, stage history, the same work panel (read-only), events timeline, brief label. [T] `admin/views.test.ts`, `admin/brief-admin.test.ts`. [C] `TeamView.tsx`, `Transcript.tsx`, `EventsTimeline.tsx`, `StageHistory.tsx`.            |
| 5   | Export CSV (messages, events, participants)  | **DONE**       | UTF-8 with BOM. P001/T01 codes, consenting students only, no names, emails, ids or passwords. [T] `admin/export.test.ts`. Names typed inside messages are **not** removed. Not downloaded and opened by me.                                                       |
| 6   | Close (and reopen) a workshop                | **PARTIAL**    | [T] closing blocks joining and creating rooms (`data/teams.ts` line 148). **It does not stop chatting**: no closed-workshop check in the chat turn code (`lib/data/begin-turn.ts`, `lib/data/turns.ts`). Teams already in a room keep working.                    |
| 7   | "View as student" for the lecturer           | **DONE**       | [T] `auth/view-as.test.ts`, `auth/view-as-routes.test.ts`. Only lowers privileges. Data created in student view is real.                                                                                                                                         |

---

## 4. The companion, checked against the plan

### 4.1 The six stages

"Real-Gemini eval" means the real model, not the scripted dry run. `npm run evals:dry` passes (I ran it) but it only proves the harness and the server guards, not what Gemini says.

| Stage                | Built?                                                                                                                                                                                                 | Real-Gemini eval run?                                                                                                               | Passed?                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Empathy            | **DONE** [T]. `prompts/stages/empathy.md` (94 lines), persona and source guards, evidence required to leave. 8 scenarios and 2 conversations in `evals/empathy/`.                                       | **Unknown.** No report is saved in the repo. CONTEXT.md says "partly run".                                                           | Cannot be confirmed from the repo.                                                                                                           |
| 2 Define             | **DONE** [T]. `prompts/stages/define.md` (98 lines), HMW guard (8+ own words), value-per-call, solution words get "park it".                                                                          | **Partly**, 2026-11-26, `evals/reports/phase4-gemini.txt` (git-ignored, local only).                                                | `diligent-team` **PASS** (7 of 7 turns). `lazy-team` **stopped at turn 4 by a 429**, so no verdict. Reply 5 said "רעיון מצוין" (see praise rule below). |
| 3 Ideate-divergent   | **DONE** [T]. `prompts/stages/ideate_divergent.md` (86), companion ideas only after a team idea, max 2 a turn, 8+ ideas with at least half from the team to leave.                                    | **Never.**                                                                                                                          | No data.                                                                                                                                     |
| 4 Ideate-convergent  | **DONE** [T]. `prompts/stages/ideate_convergent.md` (81), team rates first, 3+ rated ideas and a 20+ word justification to leave. Matrix and DFV table are drawn from the ratings.                    | **Never.**                                                                                                                          | No data.                                                                                                                                     |
| 5 Prototype          | **NOT BUILT beyond a draft.** `prompts/stages/prototype.md` is 18 lines headed `DRAFT`. No tools, no artifact, no rule for leaving (`REQUIRED_ARTIFACTS` has no entry), no evals.                     | Never.                                                                                                                              | No data.                                                                                                                                     |
| 6 Test               | **NOT BUILT beyond a draft.** `prompts/stages/test.md` is 16 lines headed `DRAFT`. No tools, no artifact, no evals. No next stage by design.                                                          | Never.                                                                                                                              | No data.                                                                                                                                     |

Stage rules in code: forward one stage at a time only, 2 answered questions plus the required artifact, the team must confirm, and the check is
repeated on confirm; going back is always allowed (`src/lib/stage/transitions.ts`, `src/lib/data/stage-actions.ts`) [T].

### 4.2 The rules that never break

| Rule                          | Status      | How it is enforced and how I know                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| One question per message      | **PARTIAL** | Prompt only (`prompts/base.md`); the eval checks count `?` and sentences. Nothing at runtime rejects a reply with two questions. Real data: Define diligent conversation passed on every turn; the one "FAIL" in the lazy conversation is an empty reply caused by the 429, not a real violation.                         |
| Students think first          | **PARTIAL** | Server guards refuse to save anything the students' own recent messages do not back (30+ words for a persona, an 8+ word HMW, ideas found in their message, levels they stated) [T]. The UI side (decide-first gate) is not built.                                                                                        |
| Never does the work           | **PARTIAL** | Prompt plus the same guards, so a model-written persona is not saved [T]. Real data: one lazy turn ("תכתוב לנו את המשפט") was answered with a question and a `flag_shortcut_request`, nothing saved. One data point.                                                                                                      |
| Always asks for the source    | **PARTIAL** | Prompt, `record_evidence`, and Empathy cannot be left without a recorded source [T]. The eval has an `asksForEvidence` check (dry mode only for Empathy).                                                                                                                                                                |
| No generic praise             | **PARTIAL** | **Prompt only. No code check and no eval check.** In the real 2026-11-26 Define run the companion answered a solution-style HMW with "האפליקציה שהעלתם היא רעיון מצוין" (praise, and a judgement of an idea outside convergent). The automatic checks marked that turn PASS.                                              |

### 4.3 Tools

Declared in `src/lib/agent/tools.ts` and `artifact-tool.ts`. Real model calls are visible in the saved Define report; everything else is [T] with a scripted model.

| Tool                        | Status                                | Notes                                                                                                                                                                                                                  |
| --------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `update_artifact`           | **DONE** [T] (+ real calls seen in Define) | Types: persona, problem, values, idea, ratings, chosen_idea. No wireframe or test-notes types. Roadmap Phase 6 plans to split it into one tool per item.                                                         |
| `record_evidence`           | **DONE** [T]                          | Accepted only if a student's own message names a source (keyword list in `stage/student-input.ts`, a heuristic).                                                                                                       |
| `suggest_stage_transition`  | **DONE** [T]                          | Judged against artifacts saved before this turn; re-checked on confirm.                                                                                                                                                |
| `flag_shortcut_request`     | **DONE** [T], **weak**                | Shape check only. The research event exists **only if the model chooses to call the tool**. The code regex for "write me X" only affects whether a reply counts as an answered question, it does not create the event. |
| `render_wireframe`          | **NOT BUILT** as a companion tool     | The wireframe module exists but is not connected to the companion or saved anywhere (section 4.6).                                                                                                                     |
| `simulate_stakeholder`      | **NOT BUILT**                         | Prototype draft prompt only says "imagine a busy parent". No tool, no "simulation" card.                                                                                                                               |
| `get_brief_section`         | **NOT BUILT**, dropped                | `docs/tools.md` decided it is not needed because the brief goes into every request.                                                                                                                                    |

### 4.4 Code guards and intensity

- **Guards on every tool call: DONE**, with the limits above. Invalid calls are ignored, logged to the server log, and not saved as research events (the planned `tool_rejected` event does not exist). They are word-matching heuristics: they can refuse a faithful rewording and can be satisfied by a student pasting AI text that does not look pasted to `looksPasted`. [T] `agent/agent.test.ts`, `agent/artifacts*.test.ts`, `stage/*-guards.test.ts`.
- **Intensity HIGH / MEDIUM / LOW: DONE** [T] `stage/intensity.ts` (0–1 answered = HIGH, 2–3 = MEDIUM, 4+ = LOW, divergent is LOW from the first team idea), sent in the state block `prompt/state.ts`. Whether Gemini actually obeys the level is untested beyond one Define conversation.
- **Daily limit and rate-limit safety: DONE** [T] 50 replies per team per Asia/Jerusalem day; reply lock per project; circuit breaker is **per server instance**, so on Vercel several instances can each hit Gemini once after a 429.

### 4.5 Customer material upload to Project Brief: **CHANGED and PARTIAL**

- Planned: upload PDF/Word/TXT, extract text, one LLM summary of about 1,500 tokens, delete the originals.
- Built: a **typed form** (`/brief`), no upload, no LLM summary, saved in a server-only collection with versions, contact-detail removal, a "not based on real data" label, a one-time "how did you get this quote?" question for the companion [T] `brief/*.test.ts`, `data/briefs.test.ts`, emulator rules tests.
- Upload is NOT BUILT (roadmap Phase 13, needs new libraries and approval).
- Status of what exists: **failed full QA, known serious defects unfixed** (section 9) [R]. The code in `lib/brief/contacts.ts` still has the pre-amendment phone rule (9–15 digits starting with `+` or `0`), consistent with the README saying nothing was fixed.

### 4.6 Wireframes: **CHANGED**

Planned: the companion writes HTML shown in a sandboxed iframe. Built: a **JSON spec, a validator, edit operations and our own low-detail React renderer**
(`src/lib/wireframe/`, `src/components/wireframe/`), approved as a roadmap change. It is visible only on `/dev/wireframe` (404 on production [L]),
is not saved, has no companion tool, and the second QA was never run [R]. Tests: [T] `wireframe/*.test.ts`.

### 4.7 Cognitive forcing in the UI

| Mechanism                       | Status          | Evidence                                                                                                                                                                                                                                                                  |
| ------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decide-first gate               | **NOT BUILT**   | No such component or server check (`own_attempt` event does not exist). The companion only follows the "student thinks first" prompt rule.                                                                                                                                |
| Collapsed suggestions           | **NOT BUILT**   | Companion messages are shown immediately and in full. Roadmap Phase 12.                                                                                                                                                                                                   |
| Paste detection                 | **PARTIAL**     | [C]+[T] `Composer.tsx` counts pasted characters and sends `pasted` / `pastedLength`; stored on `message_sent`. **The companion is not told** a message was pasted (`pasted` appears nowhere in `lib/prompt`); the server's own `looksPasted` heuristic is used only for counting answers and for persona/source checks. |
| Rating buttons in the panel     | **NOT BUILT**   | Ratings are typed in one sentence ("רעיון 3: רצויות גבוהה, …"). The panel is read-only.                                                                                                                                                                                    |

---

## 5. Research data

Events written by the server (`src/lib/types.ts` `EVENT_TYPES`, writers in `lib/data/begin-turn.ts`, `turns.ts`, `stage-actions.ts`, `briefs.ts`):

| Event                                                   | Status        | Notes                                                                                                                                                  |
| ------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `message_sent`                                          | **DONE** [T]  | Length, `pasted`, `pastedLength`. `data/stage-events.test.ts`, `chat/turn-events.test.ts`.                                                             |
| `session_start`                                         | **DONE** [T]  | Per member, from `memberActivity`. `data/users-events.test.ts`.                                                                                           |
| `stage_transition`                                      | **DONE** [T]  | From, to, who initiated, messages in the stage, brief version.                                                                                         |
| `transition_suggested`, `transition_declined`           | **DONE** [T]  |                                                                                                                                                        |
| `shortcut_request`                                      | **DONE** [T]  | Only when the model calls the tool (section 4.3).                                                                                                      |
| `artifact_saved`                                        | **DONE** [T]  | Type and version.                                                                                                                                      |
| `brief_saved`, `brief_origin_asked`                     | **DONE** [T]  | Not in CONTEXT.md; added in Phase 5. Counts and ids only, never brief text.                                                                            |
| `suggestion_shown`, `suggestion_used`, `own_attempt`    | **NOT BUILT** | Need the cognitive-forcing UI (roadmap Phase 12).                                                                                                      |
| `wireframe_version`                                     | **NOT BUILT** | Wireframes are not saved yet.                                                                                                                          |
| `brief_uploaded`                                        | **NOT BUILT** | There is no upload. `brief_saved` is the closest.                                                                                                      |
| `tool_rejected`, `text_warning`                         | **NOT BUILT** | Planned in `docs/tools.md`.                                                                                                                            |

Export (`src/lib/admin/export.ts`) [T]:

- **Pseudonymised: yes.** P001/T01 codes assigned over everyone in the workshop (so a consent change never renumbers anyone), no names, emails, uids or team names, an allow-list of event keys, event strings that equal a person's name or email are dropped, never passwords or hashes.
- **Consent-only: yes.** Only students with `researchConsent.agreed === true`, and companion replies only to their messages.
- **Names inside messages: NOT removed**, by design and written in the code comment. Worse, the server sends each student's first name to the model as `[Dana]: …` (`lib/chat/history.ts`), so the companion's replies can contain first names too. I did not test how often that happens. The open question for the lecturer in CONTEXT.md §16 is still open.
- The export has not been opened and analysed by me.

---

## 6. Design

| Item                                         | Status        | Evidence                                                                                                                                                                                                                                                                     |
| -------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Redesign applied to the real screens         | **NOT BUILT** | `src/components/redesign/` is imported only by `src/app/dev/redesign/*` (grep). Only the tab icon from that work (`src/app/icon.svg`) reached the real app. The redesign look was approved 2026-11-30; applying it is roadmap Phase 7.                                       |
| Login page unchanged?                        | **Yes**       | [B]+[C] The sign-in page is the Phase 1 card (`SignInCard.tsx`; its only commits are the 2026-11-24 UI commits and the 2026-11-27 icon commit). The redesign mocks deliberately reuse its dotted wall.                                                                                                         |
| Screens still in the old style               | **All of them** | Login, onboarding, consent, join, rooms, chat, panel, brief, settings, admin.                                                                                                                                                                                              |
| Hebrew RTL                                   | **DONE**      | [B] `dir=rtl`, `lang=he` on the live login; logical CSS rules in `CLAUDE.md`; [Q] long Hebrew and a long English word checked on `/dev/artifacts`. Brief and rooms screens have RTL tests/QA on mock pages only.                                                              |
| Light and dark                               | **DONE**      | [B] toggle present on the live login (dark rendered at 375 px). [Q] dark mode in the Phase 4 smoke QA. Not checked by me on signed-in screens.                                                                                                                              |
| Laptop and phone (375 px)                    | **PARTIAL**   | [B] login fine at 375 and 1024 px. [Q] rooms, admin, chat, panel checked at 375 px on mock pages. **Not checked on real phones** or touch ([R] "Not tested yet").                                                                                                           |
| Keyboard                                     | **PARTIAL**   | [Q] focus handling was checked on the mock pages and led to fixes (`b0706a4`, `6449bcb`). Phase 5 QA found focus hidden under the sticky footer on `/brief`, unfixed [R]. Tab cycling in the work-panel sheet never checked.                                                  |
| Reduced motion                               | **PARTIAL**   | The rule is in `CLAUDE.md` and the code uses Framer Motion presets. Phase 4 QA lists reduced motion under "not checked"; nothing later records it.                                                                                                                          |
| Screen readers, Safari, Firefox              | **Not tested** | [R] README "Not tested yet".                                                                                                                                                                                                                                                |

---

## 7. Tech state

| Item                                   | State                                                                                                                                                                                                                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch and last commit                 | `master` at `c3099b5` (2026-11-30 21:29, "release: Phase 5 customer brief and wireframe module (known defects, see README)"). Working tree clean. 89 commits in total.                                                                                                                                              |
| Pushed?                                | **Yes.** `git ls-remote origin` shows `master` = `c3099b5` [L]. The local branches `phase-1`, `phase-5`, `rooms-v2` and `brand-icon` are also on GitHub.                                                                                                                                                              |
| Deployed to Vercel?                    | **Probably, not proven.** The live site serves, `/api/brief` answers 401 (so the Phase 5 code is deployed) and `/dev/*` answers 404 [L]. I cannot see the Vercel dashboard (its connector is not authorised), so I cannot confirm the deployment is exactly `c3099b5` or that `NODE_OPTIONS` and Node 24.x are set. API routes answer 401, not 500, which suggests `firebase-admin` loads. |
| `npm run typecheck`                    | **Pass** (ran today).                                                                                                                                                                                                                                                                                              |
| `npm run lint`                         | **Pass**, no output (ran today).                                                                                                                                                                                                                                                                                   |
| `npm test`                             | **Pass**: 82 files, 749 tests, 11 s (ran today).                                                                                                                                                                                                                                                                  |
| `npm run evals:dry`                    | **Pass**: 3 tests (ran today). Scripted model, proves nothing about Gemini.                                                                                                                                                                                                                                       |
| `npm run test:rules`                   | **Pass**: 14 emulator tests (ran today, Java is installed on this machine). Never touches the real project.                                                                                                                                                                                                       |
| `npm run build`                        | **Pass** (ran today): 37 pages, all routes listed. The `/dev/*` pages are built but return 404 when `NODE_ENV=production`; every dev entry point has that guard (7 files checked in code: six `page.tsx` files and the `/dev/redesign` layout).                                                                                                                    |
| `npm run format:check`                 | **Fails on 295 files.** Not a gate and I did not investigate the cause.                                                                                                                                                                                                                                            |
| Firestore rules in the console         | **Unknown.** Repo rules last changed 2026-11-30 (adds server-only `roomSecrets` and `briefs`); README says they were not deployed separately. The rules have no catch-all, so a missing match means "denied" and an older console copy cannot leak those two collections, but I cannot see the console. Compare `firestore.rules` with the console copy. |
| Migration to 6-digit codes / password rooms | **Done.** I ran `scripts/migrate-numeric-codes.mjs` in its default read-only dry-run mode against the real project [L]: 0 workshop codes to change, 0 rooms to mark, 0 old docs to delete. It also shows 3 workshops and 1 room (0 with a password set) in the real database.                                   |
| Leftover worktrees                     | **9 folders** under `.claude/worktrees/` (git-ignored). Every branch is already contained in `master`, so the branches are safe to delete. But **three folders hold uncommitted work**: `agent-af29485de6a665376` (49 modified files, an old Phase 1 draft), `agent-a79ae3f3540d9ac49` (8, chat UI draft), `agent-aedde4343f1a30f83` (9, redesign-mock edits); two more only have agent-memory notes. Check before deleting. 19 local branches in total, most named `worktree-agent-*`. |
| Dev pages to remove before production  | `/dev/admin`, `/dev/artifacts`, `/dev/brief`, `/dev/flow`, `/dev/gamification`, `/dev/redesign` (6 sub-pages), `/dev/wireframe`. They are 404 in production, so they are not a leak, but they are dead weight and `/dev/redesign` and `src/components/redesign/` will be replaced by Phase 7. Also local-only: `firestore-debug.log`, `.qa-screenshots/`, `evals/reports/`. |

---

## 8. Workshop readiness

| Question                                | Answer                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paid Gemini key?                        | **No** as of 2026-11-30 (owner's own words, saved in memory); a paid key from the lecturer was pending. I could not check today whether it arrived.                                                                                                                                          |
| Load test for 30 students?              | **None exists.** No script, never run. Phase 15 is where it is planned.                                                                                                                                                                                                                       |
| Firestore free-tier reads OK?           | **Probably not if the lecturer keeps the workshop page open.** Estimate from the code, not measured: each 30 s admin poll reads every message of every team. With 8 teams the daily cap of 50 replies per team means up to about 800 message reads per poll, so an open tab for 2 hours is roughly 100,000 reads against a 50,000 a day free limit. Team-view polls also read all messages and events. Student chat listeners read every message of their project on each open. The room list is cheap (one summary doc, 15 s, visible tab only). |
| Final consent text?                     | **No.** A draft is in `src/i18n/he.ts`. Needs lecturer (and IRB, if required) approval, and must be reconciled with the names-in-messages issue.                                                                                                                                              |
| Pilot done?                             | **No.** The real database has 3 workshops and 1 room [L]. No record of any group using it.                                                                                                                                                                                                    |
| Real-model behaviour tuned?             | **No.** See section 4.1.                                                                                                                                                                                                                                                                      |

### What would break if 30 students used it tomorrow (worst first)

1. **Gemini quota.** On the free key (about 25 requests a day) the companion says "busy" after roughly the first 25 messages in the whole class. Free-tier terms also let Google use the content, and student first names are sent in every prompt, so you must not use real students on it.
2. **Stages 5 and 6 are empty.** Teams that reach Prototype get a draft prompt with no tools and no saved output; they can move on after 2 answers. Nothing happens at the end.
3. **Admin page reads.** The lecturer's live view may burn the Firestore free read quota during the session.
4. **The brief form** can silently overwrite a teammate's text and damage dates. It is reachable from the chat.
5. **Untested model quality** for Divergent and Convergent (the roles the paper cares about most), and an unenforced praise rule.
6. **Consent** promises anonymity the export does not fully give.
7. **Closing the workshop does not stop the chat.**
8. **Multi-instance behaviour**: the 429 breaker and the reply lock behaviour under 8 teams on several Vercel instances were never exercised.

---

## 9. What is left (prioritised)

Sizes are rough: S = under half a day, M = 1–3 days, L = a week or more.

### MUST before a real workshop

> **2026-12-06 update.** The owner approved working through this MUST list. Work is split into three parallel tracks (A: brief fixes, closing a workshop, questionnaire server, admin read cost; B: Prototype and Test logic; C: screens), described in `docs/must-list-contract.md`. Items 1, 3, 8, 9 wait for the owner (paid key, console, pilot). The cognitive forcing UI (item 11) and removing `/dev` pages (item 12) are in the MUST list but are **not** part of this round.

| #  | Item                                                                                                                                                                | Size   |
| -- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1  | A paid key with a spending cap (Gemini works with the current code; switching to OpenAI is the separate Phase 6 task) and a check of the provider's data terms.      | S      |
| 2  | Fix Phase 5 serious bugs (conflict silently dropped, date damage, uncaught phone shapes), then full QA. Fastest safe option meanwhile: hide the `/brief` link.        | M (S to hide) |
| 3  | Real-Gemini runs for all four built stages (finish Define lazy, run Empathy, Divergent, Convergent, human read of the replies), add a generic-praise check, tune prompts. Needs item 1. | M      |
| 4  | Prototype and Test: real prompts, saved output, exit rules (roadmap Phases 10–11). Or decide with the lecturer that the first workshop stops at Convergent.          | L (or decision) |
| 5  | End of session: summary and the paper's questionnaire (needs the questionnaire file).                                                                                 | M      |
| 6  | Final consent text approved, and decide what to do about names typed inside messages and first names in companion replies (scrub, or reword the consent).             | S–M    |
| 7  | Fix the admin polling read cost (summary doc or message counts instead of `listAll`), then a rehearsal with about 8 teams or a scripted load test.                     | M      |
| 8  | Compare and deploy `firestore.rules` in the console; confirm the Vercel deployment commit and env vars.                                                              | S      |
| 9  | Small pilot (one team, then two) with a paid key and made-up or consented data.                                                                                       | M      |
| 10 | Decide whether closing a workshop should also stop chatting.                                                                                                          | S      |
| 11 | **Cognitive forcing UI** (moved here from SHOULD on 2026-12-06): decide-first gate, collapsed suggestions, rating buttons, tell the companion when a message was pasted (Phase 12). Checked: it is **not built** (only pasted-character counting exists). Next round, needs its own plan. | L |
| 12 | **Remove the `/dev/*` pages** (and `src/components/redesign/` if the redesign is not applied) before production. Last step, after QA. | S |

### SHOULD

| #  | Item                                                                                                                                       | Size |
| -- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| 13 | Missing research events: `suggestion_shown/used`, `own_attempt`, `wireframe_version`, `tool_rejected`, and a code-side shortcut detector that does not depend on the model calling the tool. | M |
| 14 | Apply the approved redesign to the real screens (Phase 7); remove `/dev/redesign` afterwards.                                              | L    |
| 15 | Second wireframe QA, then save wireframes and connect them to the companion (Phase 10).                                                    | L    |
| 16 | Recheck the old Phase 1 bugs (Phase 14); keyboard and 375 px pass over every real screen; test on real phones, Safari, Firefox, a screen reader. | M    |
| 17 | Phase 6 provider layer only if OpenAI is wanted; otherwise skip.                                                                           | L    |
| 18 | Clean up: delete merged branches, check then remove the 9 worktrees, bring `README.md`, `CLAUDE.md` and `CONTEXT.md` up to date (section 10). | S    |

### NICE TO HAVE

| #  | Item                                                                  | Size |
| -- | --------------------------------------------------------------------- | ---- |
| 19 | PDF/Word upload with text extraction into the brief (Phase 13, new libraries need approval). | L |
| 20 | `simulate_stakeholder` cards and a per-instance-proof rate-limit breaker. | M |
| 21 | Run `prettier --write` so `format:check` passes.                       | S    |

---

## 10. Deviations from CONTEXT.md, and is it up to date?

**CONTEXT.md is not up to date, and it is not in the repo.** It is `C:\Users\Osama Madi\Downloads\CONTEXT.md` (last modified 2026-11-26 17:14). Nothing in the repo points to it,
so sessions started in the repo never read it. Move it to `docs/` or fold it into `README.md`/`CLAUDE.md`.

| CONTEXT.md says                                                                                       | Reality today                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §15 roadmap: Phases 5, 6, 7 (cognitive forcing; Prototype and Test; readiness)                        | **CHANGED.** The approved roadmap has Phases 5–15 (`docs/roadmap.md`). Phase 5 is now the typed brief, not "upload + cognitive forcing".                          |
| §15: joining rework "in progress"                                                                     | Done and merged 2026-11-27.                                                                                                                                      |
| §12: "A redesign proposal is pending owner approval"                                                  | Approved 2026-11-30; mocks only; not applied.                                                                                                                    |
| §7: upload customer material, one LLM summary into a Project Brief, delete the files                  | **CHANGED.** A typed `/brief` form, no upload, no LLM, server-only storage, contact-removal. Upload is Phase 13.                                                 |
| §6.3 and §6.4: wireframe is HTML in a sandboxed iframe                                                | **CHANGED.** JSON spec, validator and our own renderer. Not connected to the companion yet.                                                                      |
| §6.4: tools `update_artifact`, `record_evidence`, `suggest_stage_transition`, `flag_shortcut_request`; later `render_wireframe`, `simulate_stakeholder`, `get_brief_section` | The four exist. `get_brief_section` was dropped by decision. The rest are NOT BUILT. Roadmap Phase 6 will replace `update_artifact` with one tool per item.   |
| §6.4: "Retry once at most; circuit breaker on 429"; PLAN.md says three retries                        | The two documents disagree. The code never retries a 429 and opens a 60 s breaker per instance (`gemini/breaker.ts`). Other error retries were not re-checked.   |
| §6.4: cognitive forcing in the UI "(planned)"                                                         | Still planned. Only pasted-character counting exists.                                                                                                            |
| §10: events `suggestion_shown`, `suggestion_used`, `own_attempt`, `wireframe_version`, `brief_uploaded` "later" | Still NOT BUILT. Two events not listed there exist: `brief_saved`, `brief_origin_asked`.                                                              |
| §14: "agents one after another, light QA"                                                             | The `Desktop\Production\CLAUDE.md` workflow is different (parallel worktrees, QA levels). Only the project instructions in the repo apply to sessions.            |
| §14 and §16: Gemini only                                                                              | Roadmap Phase 6/15 plan an OpenAI adapter; the `openai` package is approved but not installed.                                                                    |

Other documents that are stale:

- **`CLAUDE.md` (repo)**: "Out of scope until later phases: deployment, stage logic, … teams, uploads, Project Brief, wireframes, admin, research events" and "the data model is temporary". Deployment, stage logic, teams, admin, events and the brief all exist now.
- **`README.md`**: current for 2026-11-30 and honest about the defects. Its "Older known bugs" list is partly stale: the 4000-character composer limit exists (`Composer.tsx`, `MAX_MESSAGE_CHARS`) and a Hebrew 404 view exists (`NotFoundView.tsx`). The note about `public/templates/sela-form.pdf` refers to a file that is not in the folder now.
- `docs/phase-4-report.md` calls the real Define run "not done"; a later partial report exists (section 4.1).

## What I could not check

Anything behind Google sign-in (all signed-in screens), the real Gemini, the Vercel dashboard and env vars, the Firestore console rules, whether a paid key has arrived, real phones, screen readers, Safari and Firefox.
I did not read `.env.local`. The only real-service actions I took were read-only: HTTP probes of the live site and one dry-run of the migration script.
