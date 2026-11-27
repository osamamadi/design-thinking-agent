# Phase 3 contract (Team Lead -> developer, ui-designer)

Spec: `docs/phase-3.md` (Steps 1-8). Project rules: `CLAUDE.md`, `AGENTS.md` (Next.js 16: read
`node_modules/next/dist/docs/` before using any Next API). Types are already updated in `src/lib/types.ts` (the Team Lead
owns them; ask before changing). All UI strings in `src/i18n/he.ts`. No new dependencies. Do NOT touch `prompts/`.
Agents run ONE AT A TIME on master, no worktrees. `UserProfile`, `Project`, `Team`, `Workshop`, `Message`, hook result types,
error codes, admin types: all in `types.ts` (read it first). `Conversation` is gone: it is now `Project`.

> **Staff role removed on 2026-11-25.** There are exactly two roles, `admin` and `student`. `STAFF_EMAILS` is no longer
> read, a stored `role: "staff"` is read as `student` and rewritten by `resolveCaller`, `x-view-as: staff` is invalid
> (ignored), and the admin area is admin-only. The sections below describe the current behaviour.

## Run order

| #   | Agent       | Scope                                                                                              |
| --- | ----------- | -------------------------------------------------------------------------------------------------- |
| A   | developer   | Steps 1-3: roles, data model + repositories, `DocStore.query`, rules, cleanup script, tests         |
| B   | developer   | Steps 5-6 server side + student-flow routes + all student hooks (`/api/session`, consent, join, team, chat, stage) |
| C   | ui-designer | Step 4-5 UI: consent, join, team screens, shell/sidebar, home, chat header, composer, settings      |
| D   | developer   | Step 7 server side: `/api/admin/*`, CSV export, admin hooks, tests (Step 8)                         |
| E   | ui-designer | Step 7 UI: `/admin`, workshop view, team view                                                       |
| F   | developer   | Evals harness update, README, final fixes                                                          |

Each agent runs `npm run typecheck`, `npm run lint`, `npm test` and fixes failures before reporting. Agents never run
`npm run evals` (real Gemini, paid); use `npm run evals:dry`.

## Firestore layout (`src/lib/data/paths.ts` is the single source)

```
users/{uid}                    + role, researchConsent{agreed,at}, activeWorkshop{id,name}   (server-written)
workshops/{workshopId}         Workshop (server-only)
joinCodes/{code}               { workshopId }  uniqueness + lookup (server-only, rules deny all)
teams/{teamId}                 Team (members[], memberIds[], projectId, ...)
roomSummaries/{workshopId}     { rooms[], updatedAt }  room list, no codes (server-only; replaces teamCodes, see docs/rooms-contract.md)
throttles/{key}                { fails, lockedUntil, updatedAt }  wrong-code throttle (server-only)
projects/{projectId}           Project (memberIds mirrors team.memberIds; replyInProgress; memberActivity)
projects/{projectId}/messages/{messageId}   Message (+ authorUid, authorName on student messages)
projects/{projectId}/events/{eventId}       { type, at, authorUid|null, data{} }
```

- Timestamps: fields whose name ends in `At` are Firestore Timestamps (admin store converts). `memberActivity` keys are uids
  (never end in "At"), values are plain numbers. `stageHistory[].at` stays a plain number.
- Join code: 6 chars, team code: 5 chars, alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0 O 1 I L). Generated with
  `crypto.randomInt`. Uniqueness through `store.create("joinCodes/{code}")` (retry on conflict, max 10 tries). Lookup is
  case-insensitive and trims spaces/dashes (stored upper-case).
- Team: 1-4 members (`MAX_TEAM_SIZE = 4`, enforced in the transaction). One team per workshop per student.
- Creating a team creates its project in the SAME transaction: `projects/{newId}` with `newProjectDoc(...)` (stage `empathy`,
  `title` = team name, `replyInProgress: null`, `memberActivity: {}`), `team.projectId`. Joining updates `team.memberIds`,
  `team.members` and `project.memberIds` together.
- No composite indexes: `DocStore.list` gets an optional `where` (`==` and `array-contains`), `orderBy` becomes optional,
  and callers sort in memory (classroom scale: ~30 users).
- Old `users/{uid}/conversations/**` is test data: nothing reads it any more. `scripts/delete-old-conversations.mjs`
  deletes all of it (see Step 2 of the spec); it only COUNTS what it would delete unless `--yes` is passed, loads `.env.local`, and is NOT run by agents.

## Roles (Step 1)

`src/lib/auth/roles.ts` (pure): `roleForEmail(email, env)` reads `ADMIN_EMAILS` (comma separated,
case-insensitive, trimmed); everyone else is `student`. Only if the Firebase token has `email_verified === true`; otherwise
`student`. `src/lib/auth/session.ts` (server): `resolveCaller(decodedToken, store, { viewAs })` -> `{ uid, role, realRole,
name, email }`; it writes the REAL role to `users/{uid}.role` (merge, only when changed; creates the user doc from
`newUserDoc` when missing) and is called by EVERY API route. `POST /api/session` returns `{ ok: true, role, realRole }` and
is called by `AuthProvider` after sign-in and again on every "view as" switch.

**View as** (`src/lib/auth/view-as.ts`): header `x-view-as: admin|student` (case-insensitive; invalid, e.g. `staff`, = none),
honoured ONLY when the real role is admin; `caller.role` = the LOWER of real role and view (student < admin), so
every check (`canAccessAdmin`, the flow's `role === "student"`) uses the effective role and a view can never raise.
`caller.realRole` is informational only. Client: `useAuth().user.role` is the effective role from `/api/session`,
`user.realRole` the real one; `useViewAs()` gives the view + setter (localStorage `dt-view-as`); every client call builds
its headers with `requestHeaders(token)` (`src/lib/auth/view-as-client.ts`); an invalid stored view is removed.
`firestore.rules` keeps `users/{uid}` update limited to `onboardingCompleted` (so `role`, `researchConsent`,
`activeWorkshop` can never be client-written) and create limited to the existing keys.

## Rules (Step 3)

```
teams/{teamId}                                read: request.auth.uid in resource.data.memberIds; write: false
projects/{projectId}                          read: request.auth.uid in resource.data.memberIds; write: false
projects/{projectId}/messages/{id}            read: uid in get(projects/$(projectId)).data.memberIds; write: false
projects/{projectId}/events/{id}              same as messages
workshops, joinCodes, roomSummaries, throttles  read, write: false   (teamCodes removed: docs/rooms-contract.md)
users/{uid}                                   unchanged (+ comment that role/consent/workshop are server-only)
```
Remove the old `users/{uid}/conversations/**` block. Tests (no emulator, no new dependency): a Vitest file reads
`firestore.rules` as text and asserts the structure above (each collection has the right `allow` lines and no client write),
and `users` update keys are exactly `['onboardingCompleted']`. Do not deploy the rules.

## Server routes (all `POST`, JSON, `Authorization: Bearer <ID token>`, `Cache-Control: no-store`; no `runtime` export)

| Route                 | Body                                  | Result (`types.ts`)  | Notes |
| --------------------- | ------------------------------------- | -------------------- | ----- |
| `/api/session`        | `{}`                                  | `SessionResult`      | sets role |
| `/api/consent`        | `{ agreed: boolean }`                 | `ConsentResult`      | writes `researchConsent {agreed, at}` (can be changed any time) |
| `/api/workshop/join`  | `{ joinCode }`                        | `JoinWorkshopResult` | student only; `not_found` / `workshop_closed`; sets `activeWorkshop` |
| `/api/team`           | `TeamActionBody`                      | `TeamActionResult`   | create: needs `activeWorkshop` (`no_workshop`), open workshop, not already in a team of it (`already_in_team`); join: by team code (`not_found`), `team_full`, `already_in_team`, `workshop_closed`. Idempotent: joining the team you are already in returns ok. |
| `/api/chat`           | `ChatRequestBody`                     | NDJSON stream        | see below |
| `/api/stage`          | `StageActionBody` (`projectId`)       | `StageActionResult`  | any member |

HTTP status: ok 200; invalid 400; unauthorized 401; forbidden 403; not found 404; reply in progress 409; daily limit 429.
`FlowErrorCode` -> status: invalid_request 400, unauthorized 401, forbidden 403, not_found 404, workshop_closed 409,
no_workshop 409, team_full 409, already_in_team 409, unknown 500. Closed workshop: blocks joining the workshop and the team;
teams that already exist keep chatting (decision, so a lecturer closing the join code never breaks a running class).
Admins do not use the student flow (`forbidden`).

## Chat turn (Step 5, `src/lib/chat/turn.ts`)

1. Membership: the project exists (`not_found`) and `caller.uid in project.memberIds` (`forbidden`).
2. Student message: `upsertStudent` with `authorUid`, `authorName` (the user's `displayName`, fallback email prefix).
3. Lock + limit, in ONE transaction on the project and team docs, BEFORE the stream starts (so the route answers with a JSON
   error status): if a companion reply already exists for this messageId -> replay it (no lock, no count). Else if
   `replyInProgress` exists, is younger than `REPLY_LOCK_TTL_MS`, and is NOT the same `messageId` -> `reply_in_progress` (409).
   Else if the team's `dailyReplies = { day, count }` for today's day (`Asia/Jerusalem`, `YYYY-MM-DD`, helper in
   `src/lib/chat/daily-limit.ts`) has `count >= DAILY_REPLY_LIMIT` -> `daily_limit` (429). Else set `replyInProgress`.
   The student message is saved only when the checks pass (a refused request must leave no message).
4. Clear `replyInProgress` in `completeTurn` (same transaction) AND in a `finally` for every other exit (error, abort with no
   text, model failure); the clear only happens if the lock still belongs to this messageId.
5. `completeTurn`: also increments `team.dailyReplies` (only for a `complete` reply, once per student message: `counted`
   flag), adds `memberActivity[authorUid]`, and writes the research events (below) in the same transaction.
6. The model history labels student messages with the author's FIRST NAME: `[Dana]: text` (first word of `authorName`;
   fallback `Student`). Applies to `toModelHistory` (history and current message). Companion text is unchanged. Prompts are
   not edited. Single-student scenarios in the evals use the name `Dana`.
7. Gemini quota / rate limit (429, `RESOURCE_EXHAUSTED`, "quota", "rate limit", any SDK shape; `src/lib/gemini/errors.ts`)
   -> `rate_limited` ("the companion is busy", never `daily_limit`). Retried at most once, and only when the suggested
   `retryDelay` is <= 2 s. The student message stays saved, the lock is released, nothing is counted; the client offers
   retry with the same messageId.
8. `ChatErrorCode` -> status: unauthorized 401, invalid_request 400, forbidden 403, not_found 404, reply_in_progress 409,
   rate_limited 429, daily_limit 429, model_unavailable 503, network 502, unknown 500. `ChatSession` maps a non-OK response
   to its code (409 -> `reply_in_progress`, 429 with code `daily_limit` -> `daily_limit`).
9. Stage actions (`stage-actions.ts`): any member; the transaction decides (first confirm wins; a second confirm reports the
   current stage, idempotent). Writes events (below) in the same transaction.
10. Reply streaming stays on the sender's browser only. Other members see the student message live (it is saved first), the
   typing note while `project.replyInProgress` is set, and the companion message when it is saved.

## Research events (Step 6) - `projects/{id}/events/{eventId}`, written by the server in the same transaction as the change

| type                    | `authorUid`  | `data`                                                             | id |
| ----------------------- | ------------ | ------------------------------------------------------------------ | -- |
| `message_sent`          | the author   | `stage`, `length`, `pasted` (bool), `pastedLength`                 | `message_sent-{messageId}` |
| `session_start`         | the author   | `stage`                                                            | `session_start-{messageId}` (when the author's last message in this project is 30+ min old, or none) |
| `stage_transition`      | actor or null| `from`, `to`, `initiatedBy` (`agent` confirm / `student` back), `messagesInStage` | auto id |
| `transition_suggested`  | null         | `to`                                                               | `transition_suggested-{replyMessageId}` |
| `transition_declined`   | actor        | `to`                                                               | auto id |
| `shortcut_request`      | the author   | `kind`, `stage`                                                    | `shortcut_request-{messageId}` |
| `artifact_saved`        | the author   | `type` (`persona`), `version`                                      | `artifact_saved-{replyMessageId}` |

`message_sent` is written when the student message is first created (not on resend); `pasted`/`pastedLength` come from the
request body (`pastedLength` capped to the text length, `pasted` false -> 0). Everything is stored for every member; the
consent filter is applied only in exports. `kind` for shortcut requests = the tool's `kind` argument (see
`src/lib/agent/tools.ts`) or `"unknown"`. `PersonaArtifact.version` increments on every persona save.

## Hooks (`src/lib/hooks`, single import `@/lib/hooks`; types in `types.ts`)

`useAuth()` (unchanged; `UserProfile` now has `role`, `researchConsent`, `activeWorkshop`; calls `/api/session` after sign-in),
`useStudentFlow(): UseStudentFlowResult`, `useFlowActions(): UseFlowActionsResult`, `useMyTeam(): UseTeamResult`,
`useProject(projectId): UseProjectResult`, `useChat(projectId): UseChatResult`, `useStageActions(projectId)`,
admin: `useAdminWorkshops(): UseAdminResult<AdminWorkshopSummary[]>`, `useAdminWorkshop(id): UseAdminResult<AdminWorkshopDetail>`,
`useAdminTeam(id): UseAdminResult<AdminTeamDetail>`, `useAdminActions(): UseAdminActionsResult`.
`useConversation(s)` are removed. `useStudentFlow`: role `admin` -> `"ready"`; student: consent null -> `"consent"`;
no `activeWorkshop` -> `"workshop"`; no team in it -> `"team"`; else `"ready"`. `useMyTeam` listens to
`teams where memberIds array-contains uid`, picks the team of `activeWorkshop` (client-filtered).

## Routes and UI (Steps 4-5, 7)

| Route               | Who              | What |
| ------------------- | ---------------- | ---- |
| `/consent`          | student          | consent card, two buttons (agree / do not agree), both continue |
| `/join`             | student          | workshop join code input, errors for wrong / closed code |
| `/team`             | student          | two options: create a team (name) -> then the team code is shown big and copyable with a "continue" button; join with team code. Errors: full team, wrong code. |
| `/` (home)          | everyone         | student: team, real stage, "continue" -> `/chat`. admin: card linking to `/admin` |
| `/chat`             | student          | the team's project chat (replaces `/chat/[id]` and `NewChatScreen`; both removed) |
| `/settings`         | everyone         | account info, research-consent control (change any time), workshop + team info |
| `/admin`            | admin            | workshops list (create + close/reopen) |
| `/admin/workshops/[id]` | admin        | teams table (auto refresh 30 s), export buttons |
| `/admin/teams/[id]` | admin            | read-only conversation with authors, stage history, persona, events timeline |

Gate (in `AppFrame`, student only): not signed in -> `/sign-in`; onboarding not done -> `/onboarding`; then by
`useStudentFlow().step`: `consent` -> `/consent`, `workshop` -> `/join`, `team` -> `/team`. The flow pages sit in the
same (app) shell-less style as onboarding (route group of the ui-designer's choice) and redirect to `/` when `step` is
`ready`... except `/team` right after creating a team, which shows the team code until "continue" is pressed.
Admin pages: non-admin users see the 404 screen (client check on `useAuth().user.role`, and every `/api/admin/*`
route returns 404 JSON for them). The sidebar shows Home, Project (students), Settings, and Admin (admin only);
"new chat" and the conversation list are removed. The user card menu gets "Research participation" -> `/settings#consent`.
Chat header: team name + member avatars (from `team.members`). Composer: disabled for ALL members while `chat.busy`, with
a small "the companion is answering" note when `chat.answeringForOther`; paste detection (`onPaste` accumulates
`pastedLength`, `pasted` true) passes `SendMeta` to `send`; `daily_limit`, `reply_in_progress` and `forbidden` errors
have their own Hebrew messages. Stage card, go-back and persona chip work for every member (they read the live project).
All Hebrew text in `src/i18n/he.ts`; consent text marked `// TODO: text to be approved by the lecturer`.
Every screen: Loading, Empty and Error states, RTL logical CSS, 375px, light/dark, reduced motion.

## Admin server (Step 7, `src/lib/admin/**`, `src/app/api/admin/**`)

Every route: verify token, `resolveCaller`, role must be `admin` (`canAccessAdmin(role)`), otherwise
`404` `{ ok: false, code: "not_found" }` (never 401/403, so the page does not exist for others; a missing/invalid token is 401).

| Route                                         | Method | Role  | Result |
| --------------------------------------------- | ------ | ----- | ------ |
| `/api/admin/workshops`                        | GET    | admin | `AdminResult<{ workshops: AdminWorkshopSummary[] }>` newest first |
| `/api/admin/workshops`                        | POST `{name}` | admin | creates workshop + joinCode -> `{ workshop }` |
| `/api/admin/workshops/[id]`                   | GET    | admin | `AdminResult<AdminWorkshopDetail>` |
| `/api/admin/workshops/[id]`                   | PATCH `{status}` | admin | close / reopen |
| `/api/admin/teams/[id]`                       | GET    | admin | `AdminResult<AdminTeamDetail>` |
| `/api/admin/workshops/[id]/export?file=messages\|events\|participants` | GET | admin | CSV, `Content-Disposition: attachment; filename=...`, UTF-8 with BOM (Excel + Hebrew), `Cache-Control: no-store` |

Dynamic route params are async in Next 16 (`await params`); check the docs.

### Export (pure functions in `src/lib/admin/export.ts`, unit-tested)

- Codes are assigned over ALL students of the workshop (consent does not change them): participants sorted by
  (user `createdAt`, uid) -> `P001`, `P002`...; teams sorted by (`createdAt`, id) -> `T01`, `T02`... (3 digits / 2 digits,
  growing if needed). No names, no emails, no uids, no team names, anywhere in the files.
- Consent filter: only participants with `researchConsent.agreed === true` appear. Messages: student messages of agreed
  authors, and the companion replies to those messages (reply id = `companionMessageId(studentId)`); everything else is dropped.
  Events: events whose `authorUid` is an agreed participant, plus team-level events (`authorUid` null) of teams that have at
  least one agreed member.
- `messages.csv` columns: `team,participant,role,created_at,text`
  (`participant` empty for the companion; `created_at` ISO 8601 UTC). `events.csv`: `team,participant,type,at,data` (`data` =
  compact JSON, with uids/names never present). `participants.csv`: `participant,team,team_code,consent_date` (no names;
  `team_code` is the real 5-char code the lecturer already knows).
- CSV escaping: quote fields with `,` `"` CR/LF, double the quotes, and prefix cells starting with `= + - @` with `'` (formula injection).
- Free text is exported as written (we do not scrub names inside messages): say so in the final report.

## Decisions already made (so agents do not ask)

- A team of 1 is allowed (target 2-4); only the maximum of 4 is enforced.
- Closed workshop blocks joins only (see above). Leaving or switching a team: not built (out of scope).
- Admins skip consent, join and team; they land on home with a link to `/admin`.
- Admin pages are client-rendered shells; the data comes only through the role-checked routes.
- Daily limit and lock live on the team/project docs; the day is the `Asia/Jerusalem` calendar day.
- Badges and XP stay per user (`users/{uid}.stats`, `badges`); project `xp` stays on the project.
