# QA report: must-list branch

Branch `must-list`, desktop only (the app is used from a PC). Local emulators and the scripted model only: no real Gemini, no real Firebase project.
The QA agent cannot edit files, so the Team Lead writes each part here from the agent's report before the next part starts.

## Part 1: automated checks (2026-12-08, HEAD e3baf48) — PASS

| # | Check | Result |
|---|-------|--------|
| 1 | `npm run typecheck` | PASS |
| 2 | `npm run lint` | PASS, no warnings |
| 3 | `npm test` | PASS, 103 files / 998 tests |
| 4 | `npm run evals:dry` | PASS, 3 files / 4 tests |
| 5 | `npm run build` | PASS, all routes generated (including `/end`, `/api/questionnaire`, `/api/wireframe`) |
| 6 | `npm run test:rules` | DEFERRED to the end of Part 3 (port 8080 is held by the running test emulator) |
| 7 | Dev-switch guard | PASS. A build with `NEXT_PUBLIC_USE_EMULATORS=1`, and one with `DTA_SCRIPTED_MODEL=1`, each stop with `DevSwitchError` (production refusal). A separate `next start` check was not run; the unit tests for the guard pass. |
| 8 | Secrets in `git diff 040e5ca` (162 files, +10636 / -390) | PASS, none found; no `.env*` tracked |

Notes (info, no bugs):
- The diff changes `prompts/stages/prototype.md` and `prompts/stages/test.md`. These two files are listed in `docs/must-list-contract.md` as Track B's, and the contract was approved by the owner. No other file in `prompts/` changed.
- Five `e2e:*` scripts were added to `package.json`. No dependency and no lockfile change.
- Vite prints a config-loader warning during tests. It is harmless.

## Part 2: signed-in end-to-end run (2026-12-08) — PASS

Local emulators, scripted model, built-in browser, desktop. Accounts Dana, Yossi, admin, plus Maya (declined consent) for a privacy check. A first attempt was blocked because a build in the same folder put the dev server into a reload loop (my instruction error, not an app bug); the dev server was restarted and the run repeated.

| # | Step | Result |
|---|------|--------|
| 1 | Sign-in, consent, join code, create and join a password room | PASS. Wrong room password gives a clear Hebrew error. |
| 2 | All 6 stages with the scripted messages (reply, artifacts in the panel, move-on card) | PASS. Persona, problem, 9 ideas (6 the team's), ratings and chosen idea, prototype plan, wireframe and a simulation labelled as an assumption and not real feedback, test questions, feedback, decisions, wireframe v2. |
| 3 | Admin workshop page and close dialog | PASS. The dialog says students move to the summary and questionnaire, the companion stops, reopening brings everyone back. |
| 4 | Student after closing | PASS. Both students moved to `/end` live. Summary and questionnaire shown with the "sample" note. Submit (2 of 3 answered) and Skip work. "Back to chat" is hidden while closed. `/chat` and `/brief` redirect to `/end`. HTTP 409 `workshop_closed` for `POST /api/chat`, `/api/stage` and `/api/brief`; `GET /api/brief` still 200. |
| 5 | Four exports | PASS. See below. |
| 6 | Reopen, then close again | PASS, with finding 2. Left closed. |

Exports (read from the page, no files saved to disk):
- messages.csv 76 rows, events.csv 77 rows, participants.csv P001 and P002 only, questionnaire.csv header `team,participant,item,answer,submitted_at`, rows for P001 only (Yossi skipped).
- Maya declined consent: her message and its reply are in none of the files, and she is not in participants.csv.
- No real names, emails or uids in any file. P001/T01 are consistent across all four.
- The events.csv click during another download: the other three buttons are disabled while one export runs, so the second click does nothing and works after the first finishes. By design, not a bug (`ExportPanel.tsx`), but see finding 1.

Findings:
1. Minor (UX): while one export runs the other three buttons are disabled with no text saying why, so it looks like a dead click. `src/components/admin/ExportPanel.tsx`.
2. Minor (copy vs behaviour): after the admin reopens the workshop, students on `/end` are not moved back to the chat. The page switches to "the workshop is still open" with a working "back to chat" link, but the close dialog says reopening "returns everyone to the chat".
3. Minor (test setup only): after `e2e:reset`, an origin used earlier logs `auth/invalid-refresh-token` and a Firestore assertion until a fresh sign-in, from stale browser storage. To be noted in `docs/E2E-LOCAL.md`.

Not tested: the refused-send message in the chat UI (there is no UI path to send while closed, only the 409 was checked); Yossi sending messages; moving or removing members and resetting room passwords; dark mode and long-text RTL (Part 3); saving real files.

## Part 3: Track C browser checks and adversarial checks (2026-12-08) — PASS, 8 minor findings

Desktop, 1280x800, light and dark. Rules tests were run afterwards with the test servers stopped: `npm run test:rules` PASS, 25 of 25 (this closes the deferred row 6 of Part 1).

Side effects on the test data only (local emulator): Dana's questionnaire now has 3 of 3 answers; an account qa-new@e2e.test was created. Nothing real was touched.

| # | Check | Result |
|---|-------|--------|
| 1 | Admin close and reopen, questionnaire export button | PASS with minor. Close is an inline confirm, not a dialog: Esc does nothing and focus drops to the page body (F1). Reopen is one click with no confirmation. The questionnaire export button is the 4th export button. |
| 2 | Light and dark mode on `/end`, panel sections, wireframe, edit dialog, admin | PASS. No unreadable contrast or clipped text. |
| 3 | Keyboard on `/end` | PASS. Tab order sensible, visible focus rings, radios work with Space and arrows, Submit with Enter, focus moves to the "saved" heading, the "answered 3 of 3" count is in a live region. |
| 4 | Wireframe edit dialog | PASS. Focus trap holds over 100 Tab presses, Esc closes and returns focus, edits survive reopening, save works, every mock outcome (conflict, structure changed, 20 versions, workshop closed, network) shows its own message and keeps the edits. |
| 5 | Consent card | PASS with minor (F8). Six points, plural gender-neutral Hebrew, equal-weight buttons, fine in both themes. Nothing in the UI marks it as a draft. |
| 6 | RTL with long text | PASS. A 210-character English word and long Hebrew wrap without horizontal overflow on `/end`, the panel and `/dev/brief`. |
| a | Contact removal | PASS with minor (F4). 90 shapes tried: dates, ISBNs, prices, years, times and ids are kept; phones, emails (also Hebrew) and Arabic or full-width digits are removed; hostile 200k-character inputs take 24 to 245 ms. Unresolved comparisons are never dropped. |
| b | Closed workshop | PASS with minor (F5). Chat, stage, brief save, wireframe save, join and create room all refuse. |
| c | Questionnaire | PASS. Rules deny all client access; the placeholder is never served in production; only a student in a team can submit. |
| d | `/api/wireframe`, rules | PASS. The rules diff adds only the `questionnaires` block. |
| e | Prototype and Test guards | PASS with minor (F6). |
| f | Admin read cost, message count coupling, `?since=` | PASS with minor (F7). |
| g | Hardcoded Hebrew or physical CSS in the new code | PASS. None. |

Findings (all minor):
- F1. The close confirmation has no focus management: Esc does nothing and focus falls to the page body. `src/components/admin/WorkshopList.tsx`.
- F2. Reopening has no confirmation, and the copy "reopening returns everyone to the chat" does not match what happens (students on `/end` get a "back to chat" link; see Part 2 finding 2).
- F3. A closed workshop's join code is dark grey on grey. It looks deliberate (dimmed because the code no longer works). Left as is.
- F4. Contact removal misses `05-1234567`, `00972...` forms, digits separated by newline or tab, `@handles` and spelled-out emails. It also removes 9-digit ids starting with 03 (safe direction). `src/lib/brief/contacts.ts`.
- F5. Gaps in the closed rule: `/api/team` leave and set_password still work after close; `/api/stage` checks outside its transaction; `begin-turn` trusts only the team's copy of the flag, so teams created before this change stay open until `scripts/sync-workshop-closed.mjs --apply` runs (the owner's step); closing writes teams in chunks, so a failed middle chunk leaves some teams closed (retry fixes it).
- F6. A student can paste the companion's simulated reaction as "real feedback" and the feedback guard accepts it, because it is in their own message. `src/lib/stage/test-guards.ts`.
- F7. Exported message text keeps emails and phone numbers that students type into chat, while the consent says no email addresses (it warns only about names). The admin "last activity" can move on non-message updates.
- F8. The consent card shows no draft marker; the only marker is a code comment. It must not ship before the lecturer approves it, including the claim that taking part does not affect the grade.

Not tested: real file downloads; the live `/chat` panel in Prototype and Test (covered through the `/dev/prototype` mock because the workshop was closed); a real second editor for the wireframe conflict; a real screen reader (DOM, focus and live regions only); `npm run build` and the full `npm test` in this part (done in Part 1).

## Fix loop 1 (2026-12-08) — merged, automated re-check PASS

Fixed (branches `must-fix-a` and `must-fix-c`, plus one change by the Team Lead):
- Part 2 finding 1 and the export button: a status line now says which file is downloading and that another can follow.
- F1: the close confirmation moves focus into itself, Esc cancels, focus returns to the Close button.
- F2: both places that said reopening "returns everyone to the chat" now say everyone can go back to the chat from the summary page. Behaviour is unchanged.
- F4: contact removal now also catches `05-1234567`, `00972...` / `00-972-...` and digits split by a newline or tab. 27 new test rows, none of them damages dates, ISBNs, prices or ids.
- F5: `beginTurn`, `/api/stage` (inside its transaction) and the brief save now treat the workshop as closed when EITHER the team's copy OR the workshop document says so, so teams created before the copy existed are covered even before `scripts/sync-workshop-closed.mjs --apply` runs. Cost: one extra document read per chat turn, two per stage action.
- F6: feedback that is mostly a saved simulated reaction is refused (70% of its words in one simulation and at least half of that simulation's words); a short real quote that shares a few words is saved. Hebrew, Arabic, English tested. The Test state block tells the companion that only real people's words count.
- F7 and F8: the consent point on names now also names email addresses and phone numbers; the card shows a "draft, waiting for the lecturer's approval" marker (one string and one element, easy to delete after approval).
- Part 2 finding 3: notes added to `docs/E2E-LOCAL.md` (stale tokens after reset; never build while the e2e dev server runs).

Re-checked after the merge (no browser run): typecheck, lint, 1038 tests, dry evals 4 of 4, rules tests 25 of 25, production build. The UI agent checked its own changes in a real browser (desktop, light and dark). The new brief-save closed check has no dedicated test for "closed only in the workshop document"; the existing closed-brief test still passes.

Left as they are: F3 (dim join code on a closed workshop, looks deliberate); `/api/team` leave and password reset after close; chunked close writes (a retry fixes a failed middle chunk); `@handles` and spelled-out emails in contact removal; the admin "last activity" can move on non-message updates.
