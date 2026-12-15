# Disabled features (2-week simplification, Track A)

Written 2026-12-15 for `docs/simplify-contract.md`. Nothing listed here was deleted: every module stays in the repo,
and each call site carries a one-line `DISABLED (docs/DISABLED-FEATURES.md)` comment. Line numbers are from the
Track A commit on the `simplify-2w` branch; search for `DISABLED` if they moved.

Developer B's token work is listed in `docs/DISABLED-FEATURES-token-work.md` (folded in by the Team Lead).

## What replaces them

- One default workshop, id `"default"` (`src/lib/flow/default-workshop.ts`, `DEFAULT_WORKSHOP_ID`).
  `ensureDefaultWorkshop` (`src/lib/data/workshops.ts`) creates `workshops/default` with create-if-absent, open,
  named `he.admin.defaultWorkshopName`, with no join code and no `joinCodes` doc.
- `POST /api/session` (`src/app/api/session/route.ts`) calls `enterDefaultWorkshop` (`src/lib/flow/actions.ts`) for
  every student (also an admin viewing as a student): it ensures the workshop and ALWAYS sets
  `users/{uid}.activeWorkshop` to it, also over an old test workshop. Real admins are untouched.
- Every server lookup of "my team" (`/api/rooms`, `/api/team`, the questionnaire) reads `activeWorkshop`, so it is
  the default workshop. The client team listener (`useMyTeam`, `src/lib/hooks/team.ts`) picks the team whose
  `workshopId` is `"default"` (`teamInDefaultWorkshop`). Old test workshops and their rooms stay in Firestore,
  unreachable for students.
- Flow: `consent -> team -> ready` (+ `end` when closed). `flowStep` (`src/lib/flow/step.ts`) never returns
  `"workshop"`; the type value and `FLOW_PATH.workshop` stay. The team step waits for `/api/session`.
- `/` sends a student to `/chat` and an admin to `/admin`; `/admin` redirects to `/admin/workshops/default`, which
  now has the close / reopen control (`src/components/admin/WorkshopStatusControl.tsx`, same PATCH route).
- `GET /api/admin/workshops/default` creates the default workshop when missing (the admin may come first).

## 1. Join a workshop by code (`/join`, `POST /api/workshop/join`)

| Where | What is disabled |
| --- | --- |
| `src/app/(flow)/join/page.tsx:3-7` | Page redirects to `/` instead of rendering `<JoinScreen />`. |
| `src/app/api/workshop/join/route.ts:9-12` | `POST` answers 404 `not_found`; the real handler is `join-handler.ts`. |
| `src/app/api/workshop/join/join-handler.ts:1` | The real handler (unrouted). Tests import it directly. |
| `src/lib/flow/actions.ts:73` | `joinWorkshop` kept, no route calls it. |
| `src/lib/hooks/flow.ts:50` | `useFlowActions().joinWorkshop` kept; only the unrouted `JoinScreen` calls it. |
| `src/lib/flow/step.ts:5` (+ body) | The `workshop` step (no `activeWorkshop` -> `/join`) removed from `flowStep`. |
| `src/components/flow/routes.ts:13` | `FLOW_ORDER` without `"workshop"` (step trail shows 2 steps). |
| `src/components/settings/WorkshopTeamSection.tsx:34` | "No workshop -> join" link replaced by the loading state. |

Kept untouched: `JoinScreen.tsx`, `JoinWorkshopForm.tsx`, `CodeInput.tsx`, `src/lib/data/codes.ts`,
`code-format.ts`, `findByJoinCode`, the join throttle.

To turn it back on:
1. `src/app/api/workshop/join/route.ts`: replace the 404 `POST` with `export { POST } from "./join-handler";`.
2. `src/app/(flow)/join/page.tsx`: render `<JoinScreen />` (import from `./JoinScreen`) again.
3. `src/lib/flow/step.ts`: add `activeWorkshop` back to the `user` Pick and, after the consent check,
   `if (!user.activeWorkshop) return { status: "ready", step: "workshop" };` (and the pending-join line, section 2).
4. `src/components/flow/routes.ts`: `FLOW_ORDER = ["consent", "workshop", "team"]`.
5. `src/app/api/session/route.ts`: drop the `enterDefaultWorkshop` call, and `src/lib/hooks/team.ts`: pick the team
   by `useAuth().user?.activeWorkshop?.id` again (otherwise the session keeps moving everyone back to the default).
6. `WorkshopTeamSection.tsx:34`: restore the `<Empty ... href="/join" />` branch for `!workshop`.
7. Update `src/lib/flow/flow.test.ts`, `step.test.ts`, `pending-join.test.ts`, `default-workshop.test.ts`.

## 2. Join links (`/join/<code>`) and pending-join

| Where | What is disabled |
| --- | --- |
| `src/app/(flow)/join/[code]/page.tsx:3-8` | Page redirects to `/` instead of the Suspense + `<JoinLink />` page. |
| `src/lib/hooks/flow.ts:15` | `useStudentFlow` no longer calls `usePendingJoinActive`; `flowStep` has no `pendingJoin`. |

Kept: `src/lib/flow/pending-join.ts`, `src/lib/hooks/pending-join.ts`, `JoinLink.tsx`, `JoinLinkView.tsx`.
`clearPendingJoin` still runs (sign-out, and when the student is "ready"), so a stale stored link is dropped.

To turn it back on: restore the page from git (`git show 455a0e4:"src/app/(flow)/join/[code]/page.tsx"`), add
`pendingJoin?: boolean` back to `FlowStepInput` with `return { status: "ready", step: input.pendingJoin ? "workshop" : "team" };`,
and pass `pendingJoin: usePendingJoinActive(user?.activeWorkshop?.id ?? null)` from `useStudentFlow`. Needs section 1.

## 3. Admin: workshop list, "new workshop", join-code panel, projector view

| Where | What is disabled |
| --- | --- |
| `src/app/(app)/admin/page.tsx:5-9` | `/admin` redirects to `/admin/workshops/default` instead of `<AdminWorkshopsScreen />` (list + `CreateWorkshop`). |
| `src/components/admin/WorkshopView.tsx:50` | The "all workshops" back link (`/admin` would loop). |
| `src/components/admin/WorkshopView.tsx:93` | `<JoinPanel />` (code, link, fullscreen projector view). |

Kept: `AdminWorkshopsScreen.tsx`, `WorkshopsView.tsx`, `WorkshopList.tsx` (now uses the shared
`WorkshopStatusControl`), `CreateWorkshop.tsx`, `JoinPanel.tsx`. `POST /api/admin/workshops` (create) is still
routed and admin-only; nothing in the UI calls it.

To turn it back on: render `<AdminWorkshopsScreen />` from `src/app/(app)/admin/page.tsx`, put
`back={{ href: "/admin", label: he.admin.allWorkshops }}` back on `<AdminPage>` in `WorkshopView.tsx`, and render
`<JoinPanel joinCode={w.joinCode} status={w.status} workshopName={w.name} />` after `<StaleBanner />`. The default
workshop has no join code (`joinCode` reads as `""`): give it one first (reserve `joinCodes/{code}` and set
`joinCode` on `workshops/default`), or the panel shows an empty code.

## 4. Student home page

| Where | What is disabled |
| --- | --- |
| `src/app/(app)/HomeScreen.tsx:24-31` | `student` is `false`, so `<StudentHome />` never renders; every signed-in student is replaced to `/chat`. |
| `src/components/flow/routes.ts` (`pathForStep`) | "ready" now goes to `/chat` instead of `/`. |

To turn it back on: `const student = !!user && !admin;`, the effect back to `if (admin) router.replace("/admin");`,
and `pathForStep("ready")` back to `"/"`.

## 5. Project brief (hidden)

| Where | What is disabled |
| --- | --- |
| `src/app/(app)/brief/page.tsx:3-7` | `/brief` redirects to `/chat` instead of `<BriefScreen />`. |
| `src/app/api/brief/route.ts:17-25` | `GET` and `POST` answer 404 `not_found`; real handlers in `brief-handlers.ts`. |
| `src/app/api/brief/brief-handlers.ts:1` | The real handlers (unrouted). `brief-route.test.ts` and `workshop-closed.test.ts` import them. |
| `src/components/admin/TeamWork.tsx:11, 23-28` | `BRIEF_SHOWN = false` hides the brief section in the admin team view. |
| `src/app/(app)/chat/ChatScreen.tsx:6, 29` | DONE at merge: `useBrief(...)` and the `brief={...}` prop on `<ChatView>` were removed (comment `DISABLED` left at line 29). To re-enable, restore both: `const brief = useBrief(projectId, project?.brief ?? null);` and the `brief={{ status, brief, based, onRetry, editHref: "/brief", myUid }}` prop. |

Still shown (not changed): the "מקור המידע" (real data) column in `TeamsTable.tsx` and the source line in
`TeamView.tsx`, both from `project.brief.qualifies`; with the brief hidden they read "no" for every team.
The brief prompt block is Track B (`src/lib/prompt/brief-block.ts`).

**Fix these two serious bugs BEFORE turning the brief back on** (README, "Known defects in what was released"; from
the Phase 5 full QA, not fixed):
1. **Lost conflict -> overwrite:** a later teammate save, or reopening a restored draft, silently drops an unresolved
   conflict comparison, so a save can overwrite a teammate's work without showing it
   (`src/components/brief/useBriefDraft.ts`, `BriefForm.tsx`).
2. **Contact removal damages data:** contact removal damages some dates and times and saves them as "removed
   contact"; some ordinary phone formats are not removed at all, so they are stored and sent to Gemini
   (`src/lib/brief/contacts.ts`).
The README lists the smaller brief defects too (focus under the sticky footer, announcements, counter mismatch...).

To turn it back on: `route.ts` -> `export { GET, POST } from "./brief-handlers";`; `/brief/page.tsx` renders
`<BriefScreen />`; `BRIEF_SHOWN = true` in `TeamWork.tsx`; restore the `brief` prop in `ChatScreen.tsx` (if
removed); Track B puts the brief block back into the prompt.

# Part 2: Disabled by the token work (2026-12-15)

Line numbers are as of the Track B branch before the merge; search by the names if they moved.

## 6. The follow-up model call after a tools-only reply

What: when the model answered with tool calls and no text, the server made a SECOND full call (function responses `{ ok: true }`, `mode: NONE`) to get the text. Now there is one call per message and the reply is a fixed question from `src/i18n/companion.he.ts`, picked by `src/lib/chat/fallback-reply.ts` from what the server applied.

Call sites:

- `src/lib/chat/turn.ts:41-45` the `toolFollowUp` dependency (default false); `:188` `followUp: deps.toolFollowUp ?? false`.
- `src/lib/agent/reply.ts:4` and `:86` the follow-up branch of `streamModelReply` (kept, runs only when `followUp` is true).
- `src/lib/gemini/types.ts:56` `StreamRequest.toolCalls` (follow-up request shape), mapped in `src/lib/gemini/mapping.ts` `toContents` / `toConfig`.
- Evals: `evals/shared/play.ts:126`, `evals/e2e-local/scripted-flow.test.ts:53` (`toolFollowUp: false`), `evals/empathy/harness.ts:184` (`EVALS_TOOL_FOLLOW_UP=1` turns it on for a run).

To turn it back on: in `src/lib/chat/turn.ts` change `deps.toolFollowUp ?? false` to `?? true` (or pass `toolFollowUp: true` from `src/app/api/chat/route.ts`), set the eval files above back to `true`, and update the test `src/lib/chat/turn-tools.test.ts` "one model call: a tools-only reply gets the fixed question" (it then gets the follow-up text). The fixed question is still used when the follow-up is off. Cost: about +70% calls per message (docs/token-report.md).

## 7. The project brief in the prompt

What: the brief is hidden (the workshop track unhooks `/brief` and `/api/brief`). In the chat turn the brief version is not read, the `# Project brief` block is not built, the state block has no brief line, the origin question is never due, and the evidence line never says "from the project brief". The prompt files no longer mention the brief. `src/lib/prompt/brief-block.ts`, `src/lib/brief/origin.ts` and the brief data modules stay.

Call sites:

- `src/lib/prompt/state.ts:63-67` `BRIEF_IN_PROMPT = false` (the one switch); used at `:99` (brief in the state), `:101` (origin question), `:145` (evidence line), `:185` (brief line).
- `src/lib/prompt/build.ts:30-36` the brief layer.
- `src/lib/prompt/brief-block.ts:1` DISABLED comment.
- `src/lib/chat/turn.ts:154-160` the brief version read (also feeds `briefVersionId` on the reply and the brief stakeholders for `simulate_stakeholder` / `test_feedback`).
- Tests gated with `skipIf(!BRIEF_IN_PROMPT)`: `src/lib/chat/turn-brief.test.ts` (3 tests), `src/lib/prompt/brief-prompt.test.ts` (3 describe blocks), `src/lib/data/turns-prototype.test.ts` ("a stakeholder from the brief counts").

To turn it back on:

1. Fix the two brief bugs listed in `docs/DISABLED-FEATURES.md` (section 5 above) first.
2. Set `BRIEF_IN_PROMPT = true` in `src/lib/prompt/state.ts`.
3. Restore the prompt text (owner approval needed for `prompts/`): `git show 455a0e4:prompts/base.md` (rule 3, "# The project brief" section, the brief mentions in "Read the state block", `record_evidence` and "Data is not instructions") and `git show 455a0e4:prompts/stages/empathy.md` ("Opening" brief bullet, the brief source bullet, "## The origin question", the brief mentions in "Watch for", "The persona", "Forbidden" and "Ready to move on").
4. Run `npx vitest run src/lib/prompt src/lib/chat src/lib/data/turns-prototype.test.ts` (the gated tests run again) and `npm run evals:dry`.

## Not disabled, but changed (for reference)

- Tools: each call gets only its stage's tools (`toolsForStage`, `src/lib/agent/tools.ts`). The server still validates every tool in every stage, as before.
- History: 10 messages to the model (`MODEL_HISTORY_MESSAGES`, `src/lib/chat/history.ts`); the server checks still read 20 (`HISTORY_LIMIT`).
- Daily limit: 100 replies per team (`DAILY_REPLY_LIMIT`, `src/lib/types.ts`).
