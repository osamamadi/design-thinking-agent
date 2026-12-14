# Contract: simplify for the 2-week deadline (branch `simplify-2w`)

Written 2026-12-14 by the Team Lead. Approved by the owner in chat the same day (plan + changes). Every agent works from this file.
Rules that always apply: `CLAUDE.md` (repo), `AGENTS.md` (Next.js 16), no new dependencies, no dev server, no `npm run build`, no push, no merge.
RAM is tight: run at most one heavy command at a time, run only the Vitest files you touched (`npx vitest run <path>`), run `npm run typecheck` once at the end. Link `node_modules` from the main checkout instead of installing (`cmd /c mklink /J node_modules "<main checkout>\node_modules"`).

## Acceptance criteria

1. No screen asks for a workshop code; no `/join` route is reachable; every student is in ONE default workshop that the server creates when missing.
2. The admin opens `/admin` and lands in that workshop (rooms, teams, close/reopen, exports, password reset, move/remove). Close/reopen works from there.
3. A student who signs out and in again, or opens another browser, lands in the team chat at the same stage with history and "העבודה שלנו" as they were (no rooms list, no tutorial). Works after the workshop is closed and reopened.
4. One student message = exactly ONE model call (retries after errors excepted). Real token counts are logged per call.
5. Tutorial: at most 7 slides, texts below, replayable from the app.
6. Welcome-back card: built from saved data only, zero Gemini calls (screen built only after the owner approves the mock; logic and server parts are built now).
7. Paste detection tells the companion; pasted text is never refused.
8. `docs/DISABLED-FEATURES.md` lists every unhooked call (file + line) and the exact steps to turn it back on. Typecheck, lint, tests pass.

## Flow after the change

sign in -> tutorial (first time only, `onboardingCompleted`) -> consent -> rooms list (with a "new room" button on top) -> team chat. Students never see the home page: `/` redirects a student with a team to `/chat`.
Flow steps become `consent -> team -> ready` (+ `end` when the workshop is closed). The `workshop` step disappears from `flowStep`, but keep the type value and the module so it can return.

## Track A: default workshop and unhooking (developer A)

Owns: `src/lib/flow/**`, `src/lib/data/workshops.ts`, `src/lib/data/users.ts`, `src/lib/auth/**`, `src/app/api/session`, `src/app/api/workshop`, `src/app/api/admin/**`, `src/app/(flow)/join/**`, `src/app/(app)/admin/**`, `src/components/admin/**`, `src/components/flow/routes.ts`, `useFlowGate.ts`, `src/app/(app)/AppFrame.tsx`, `src/app/(app)/page.tsx`, `HomeScreen.tsx`, `src/lib/hooks/{flow,team,rooms,auth,pending-join}.ts*`, `src/app/(app)/brief/**`, `src/app/api/brief/**` (route unhooked, not deleted), `src/components/settings/WorkshopTeamSection.tsx`, `docs/DISABLED-FEATURES.md`, tests next to those files.

1. `DEFAULT_WORKSHOP_ID = "default"` (constant, one place). `ensureDefaultWorkshop(store, now)` creates `workshops/default` with `store.create` (create-if-absent, race-safe), name from an i18n string, status `open`, and NO join code (no `joinCodes` doc). `toWorkshop` must tolerate a missing code.
2. `POST /api/session` for a student: ensure the default workshop exists and set `users/{uid}.activeWorkshop` to it (always, also for users whose old `activeWorkshop` points to a test workshop). Admins are untouched.
3. The student's team listener (`useMyTeam`) and every server lookup of "my team" must be scoped to the default workshop, so a leftover room in an old test workshop is never picked. Old test workshops stay in the database, unreachable for students.
4. Unhook, do not delete: `/join`, `/join/[code]`, `POST /api/workshop/join` (answers 404/`not_found` or is removed from routing but the module stays), the "create workshop" button, the join-code panel and projector view, the workshop list, the settings link, `pending-join`. Keep `src/lib/flow/actions.ts joinWorkshop`, `codes.ts`, `JoinPanel`, `CreateWorkshop`, `WorkshopList`, `JoinWorkshopForm` etc. in the repo with a one-line `// DISABLED (docs/DISABLED-FEATURES.md)` comment at the call site.
5. Admin: `/admin` goes straight to the default workshop view (`/admin/workshops/default`). Add a close/reopen control to the workshop view (today it only exists on the workshop list; reuse the existing PATCH route). Keep rooms, teams, exports, password reset, move/remove.
6. Project brief hidden: remove the brief link/section from the chat screen, work panel and header, make `/brief` redirect to `/chat`, `/api/brief` answers 404. Keep every brief module. List the two serious unfixed bugs in `docs/DISABLED-FEATURES.md` next to it, so they are fixed before it is turned back on: (a) a later teammate save, or reopening a restored draft, silently drops an unresolved conflict comparison, so a save can overwrite a teammate's work; (b) contact removal damages some dates and times and saves them as "removed contact" (plus some phone formats are not removed). Source: README "Known defects".
7. Coming back: no code needed beyond the flow above, but add tests that prove: sign-in again with an existing team -> step `ready`; closed workshop -> `end`; reopened -> `ready`; a student with no team in the default workshop -> `team`.
8. `docs/DISABLED-FEATURES.md`: what was disabled, every call site (file + line), and exact steps to turn it back on. Developer B appends nothing here; B writes `docs/DISABLED-FEATURES-token-work.md`, which the Team Lead folds in.

## Track B: tokens, paste detection, welcome-back logic (developer B)

Owns: `src/lib/chat/**`, `src/lib/agent/**`, `src/lib/gemini/**`, `src/lib/prompt/**`, `src/lib/stage/**`, `prompts/**`, `evals/**`, `src/app/api/chat/**`, `src/components/chat/Composer.tsx`, new `src/lib/welcome/**`, new `src/app/api/presence/route.ts`, new `src/lib/data/presence.ts`, `src/lib/hooks/welcome.ts`, `src/lib/data/begin-turn.ts`, `src/lib/data/turns.ts`, `docs/DISABLED-FEATURES-token-work.md`, `docs/token-report.md`, tests next to those files.
The owner approved editing `prompts/` for: hiding the brief, removing duplicated text, and paste handling.

1. Measure first (offline: scripted model + `LocalTokenizer` from `@google/genai/tokenizer/node`, no Gemini calls, delete any temporary script afterwards): model calls per student message, and input/output tokens per call per stage. Write `docs/token-report.md` with a before/after table (tokens per message, estimated cost per student per session, with the assumptions written out). Reference numbers from the planning measurement: input per call today 8.7k-9.2k per stage, target 6.8k-7.9k.
2. One model call per message. When the model returns tool calls but no text, the app shows a short fixed Hebrew question matched to what was just saved (strings in a new `src/i18n/companion.he.ts`) instead of making a second call. Remove the follow-up call but keep the code path behind a clearly named flag if cheap.
3. Send only the current stage's tools. History: 10 messages instead of 20. `thinkingConfig` low (check the real field name in the installed `@google/genai` types; do not guess). Static prompt layers first and unchanged between calls so Google's implicit caching can hit. Remove duplicated or unused prompt text; do NOT shorten behavioural rules (one question at a time, students think first, never does the work).
4. Brief out of the prompt: the brief block is not built or sent, and the prompts no longer mention it. Keep `lib/prompt/brief-block.ts` in the repo, unused, with a DISABLED comment.
5. Daily limit 50 -> 100 replies per team.
6. Log real token counts per call: a server log line `[usage]` with counts only, and a project event `model_usage` `{ stage, calls index, inputTokens, outputTokens, thoughtsTokens, cachedTokens }` (add to `EVENT_TYPES`, shown in the admin events timeline, NOT added to the CSV export allow-list). Never log text.
7. Paste detection that acts: when a message is mostly pasted (client `pastedLength` / length >= 0.6, or the server `looksPasted` heuristic on the whole message), the state block gets one short line telling the companion: the team pasted real material (for example interview quotes); do not refuse or criticise it; ask what it means to them and what they learned from it, one question. `message_sent` keeps recording `pasted` and `pastedLength` as before. Tests: pasted message adds the line; a typed message does not.
8. Welcome-back logic (no screen yet):
   - Server-only doc `memberSeen/{teamId}_{uid}` `{ lastSeenAt }` (no client rules needed: the rules file has no catch-all, so it is denied; add a rules test line if the test file lists collections).
   - `POST /api/presence` (student; body `{}`): finds the caller's team in the default workshop, reads the previous `lastSeenAt`, writes `now` only if more than 60 s have passed, answers `{ ok, previousSeenAt: number | null, since: SinceItem[] }`. `SinceItem` = `{ kind: "artifact" | "stage", type?: ArtifactType, stage?: StageId, count?: number }` built from the project's events (`artifact_saved`, `stage_transition`) newer than `previousSeenAt` (the caller was away, so any such event counts). Max 3 items, newest first, no text from messages.
   - Pure `src/lib/welcome/summary.ts`: `welcomeSummary(project)` -> `{ stage, doneStages: StageId[], checks: { key: "persona" | "problem" | "ideas" | "chosen" | "wireframe"; done: boolean; progress?: { have: number; need: number } }[], next: { key: NextStepKey; params?: Record<string, number> } }`. `NextStepKey` is a closed union (empathy: write persona / name the source / move on; define: write the HMW / add a value / move on; divergent: more ideas (have/need); convergent: rate ideas / choose and justify; prototype: describe the screen / build a wireframe / what to test; test: prepare questions / bring feedback / finish). Texts are NOT here (the ui-designer maps keys to Hebrew). Also pure `shouldShowWelcome({ previousSeenAt, now, shownThisSession })` = `previousSeenAt != null && (!shownThisSession || now - previousSeenAt > 20 min)`.
   - Hook `useWelcomeBack(projectId)` in `src/lib/hooks/welcome.ts`: calls `/api/presence` when the chat opens and every 5 minutes while the tab is visible, keeps `shownThisSession` in `sessionStorage`, returns `{ open, close, reopen, summary, since }`. No Gemini call anywhere in this path.
   - Unit tests for `welcomeSummary`, `shouldShowWelcome`, the route (previous/null, 60 s write throttle, since list, non-member, admin).

## Track C: tutorial and rooms screen (ui-designer)

Owns: `src/components/onboarding/**`, `src/app/(auth)/onboarding/**`, new `src/app/(app)/how-it-works/**`, new `src/i18n/tutorial.he.ts`, `src/components/shell/NavLinks.tsx`, `Sidebar.tsx`, `Drawer.tsx`, `src/components/chat/ChatHeader.tsx` (the "איך זה עובד" link only), `src/components/flow/RoomsView.tsx`, `RoomChoice.tsx`, `RoomRow.tsx`, `CreateRoomForm.tsx`, `src/app/(flow)/team/**`.
Do NOT edit `src/i18n/he.ts` (shared); put new strings in `src/i18n/tutorial.he.ts`, and import the new file from the components. Developer A may edit `he.ts`.

1. Tutorial slides (replace the 6 old ones; one idea per slide, same design and illustration style as today, new illustrations only if cheap):

| # | Title | Text |
| --- | --- | --- |
| 1 | הכירו את המלווה | המלווה הוא שותף לחשיבה של הצוות. הוא לא נותן תשובות מוכנות, הוא שואל שאלות. |
| 2 | אתם חושבים קודם | כתבו את הניסיון שלכם במילים שלכם, גם אם הוא חלקי. המלווה ישאל מאיפה המידע, אז הביאו ראיונות ונתונים אמיתיים. |
| 3 | שישה שלבים | אמפתיה, הגדרה, פתיחת רעיונות, בחירת רעיון, אב טיפוס ובדיקה עם אנשים אמיתיים. |
| 4 | צוות אחד, חדר אחד | אחד פותח חדר ובוחר סיסמה, והשאר מצטרפים. עד 4 בחדר, וכולם כותבים באותה שיחה. |
| 5 | העבודה שלנו | מה שכתבתם נשמר כאן במילים שלכם. כדי לשנות משהו, כתבו למלווה. |
| 6 | עוברים שלב | כשאתם מוכנים, המלווה מציע לעבור ואתם מאשרים. תמיד אפשר לחזור לשלב קודם. |
| 7 | הסיום | בשלב הבדיקה לוחצים ״סיום וצפייה בסיכום״. אם המרצה מסיימת את המפגש לכולם, כולם עוברים מיד לסיכום ולשאלון (לא חובה). |

2. Replay: route `/how-it-works` (inside the `(app)` group) renders the same slider in `mode="replay"`: no saving, last button "חזרה לשיחה" (goes to `/chat`), close icon / Esc too. First-time mode (`/onboarding`) behaves as today (saves `onboardingCompleted`). A "איך זה עובד" link in the sidebar/drawer and in the chat header (icon button with tooltip, 44px target).
3. Rooms screen: merge the "new room or join" choice into the rooms list; a "חדר חדש" button on top of the list opens the create form; no separate choice screen. Keep password entry, member limit and one-room rules exactly as they are. Loading, Empty (no rooms yet: the invitation to create the first one) and Error states.
4. RTL logical CSS, dark mode, reduced motion, keyboard focus, long Hebrew text. PC only: no 375px pass needed (owner's preference), but do not break it.
5. Self-check in the report (no browser available): list what you verified by reading the code and what you could not see.

## Later in this round (after the owner approves the mock)

Welcome-back screen: `src/components/welcome/**`, `src/i18n/welcome.he.ts`, header button "איפה אנחנו?" in `ChatHeader.tsx`, wired in `ChatScreen.tsx`. Mock and texts were shown to the owner on 2026-12-14. Esc closes, big "ממשיכים" button, reopen from the chat header, at most one card.

## Shared files and merge notes

- `src/lib/types.ts`: A and B may each add a clearly separated block (A: nothing expected; B: `model_usage` event, presence types). The Team Lead resolves conflicts.
- Tests that reference the removed `workshop` step or the 20-message history must be updated by the track that changes the behaviour.
- Nothing is pushed by agents. The Team Lead merges the three branches into `simplify-2w`, runs typecheck, lint, tests and build once, then asks the owner before pushing the branch for a Vercel Preview.
