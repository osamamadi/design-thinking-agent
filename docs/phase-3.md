# Phase 3 — Classroom ready: workshops, teams, roles, admin page, consent, research events

> Historical spec. The `staff` role it describes was removed on 2026-11-25: the app has only `admin` and `student`
> (current behaviour: `docs/phase-3-contract.md`, README).

## Before you start
- Read `CLAUDE.md`, `docs/PLAN.md` (sections "الـ session والذاكرة", "تسجيل البحث والاستبيان",
  "أمان وأخطاء") and `docs/phase-2.md` (to know what exists).
- If the last Phase 2 eval run is not finished or not reported, run `npm run evals` once with the
  follow-up on, and include the table in the final report. Do not change prompts for it unless
  a reply has no text.
- Do NOT change any file in `prompts/` in this phase, except where a step below says so.

## Goal
The app is ready for a real classroom of ~30 students working in teams of 2–4:
- The lecturer (admin) creates a workshop and gives students a join code.
- Students sign in, agree (or not) to the research, join the workshop, create or join a team.
- Each team works on ONE shared project: one shared conversation with the companion, visible
  live to all team members.
- The lecturer and staff see every team, its stage, its persona and its conversation, and can
  export the research data.
- Research events are recorded from now on.

## Out of scope
File uploads, Project Brief, artifacts panel, the cognitive forcing UI (decide-first gate,
collapsed suggestions), wireframes, stakeholder simulation, the end questionnaire, deepening the
Define–Test prompts. Leave extension points.

## How to work
- Work through all steps on your own without stopping between them. I will check everything
  at the end.
- Use your agents one after another, never in parallel, no worktrees:
  `developer` for data model, rules, server routes and logic; `ui-designer` for the new screens
  (join flow, consent, team chat header, admin page) in the existing design system.
- After each step run typecheck, lint and tests yourself and fix failures before moving on.
- `qa-tester`: light use only, at the end, a short targeted check (see "QA" below). No full QA.
- If something is unclear, choose the most reasonable option, write it down, keep going.
  Stop only if something would break production, delete real data, or cost money beyond
  the eval run.
- At the end: commit (a few clear commits are fine) on master, push, confirm the Vercel deploy,
  and write the report described at the bottom.

## Step 1 — Roles
- `users/{uid}.role`: `student` (default), `staff`, `admin`.
- Roles come from two server env vars: `ADMIN_EMAILS` and `STAFF_EMAILS` (comma-separated,
  case-insensitive). The server sets the role on sign-in / first API call; the client can never
  set its own role. Add both env vars to Vercel (production) with my email
  `osamamadi43@gmail.com` in `ADMIN_EMAILS` for now; I will add the lecturer's email myself.
- `admin`: everything below. `staff`: read-only access to the admin page (no create/close
  workshop, no export). `student`: the normal app.
- Document both env vars (names only) in the README.

## Step 2 — Data model: workshops, teams, projects
Replace the temporary `users/{uid}/conversations` model with:
- `workshops/{workshopId}`: name, joinCode (6 chars, unambiguous letters/digits), status
  (`open` | `closed`), createdBy, createdAt.
- `teams/{teamId}`: workshopId, name, teamCode (5 chars), memberIds (2–4; max 4 enforced on
  the server), createdBy, createdAt.
- `projects/{projectId}`: teamId, workshopId, title, plus everything the conversation holds
  today (stage, stageEnteredAt, stageHistory, questionsAnsweredInStage, messagesInStage,
  completedStages, pendingTransition, shortcutRequests, artifacts).
- `projects/{projectId}/messages/{messageId}`: as today, plus `authorUid` and `authorName` on
  student messages.
- `projects/{projectId}/events/{eventId}`: see Step 6.
- One team = one project for now (keep the code ready for more than one).
- Old per-user conversations are test data: do not migrate them. Stop reading them, and give me
  a one-off script (`scripts/`) that deletes them, which I run myself. Do not run it.
- Badges and XP stay per user.
- Keep all data access behind `src/lib/data/` repositories.

## Step 3 — Firestore rules
- A team member can read their team doc, their team's project, its messages and its events.
- Nobody writes projects, messages, events, teams or workshops from the browser: all writes go
  through server routes (Admin SDK). Keep the existing rules for `users/{uid}` and the new `role`
  field must not be writable by the client.
- Admin and staff do NOT read through rules; the admin page uses server routes that check the role.
- Print the full new `firestore.rules` in the report. I will paste it into the console myself.
  Do not deploy rules.

## Step 4 — Student flow
After sign-in and onboarding:
1. **Research consent screen** (once): short Hebrew text explaining that the conversation is
   saved and may be used, anonymised, in a research study by the lecturers; participation in the
   research is voluntary and does not affect grades. Two buttons: agree / do not agree.
   Both continue into the app. Store `researchConsent: { agreed: boolean, at }` on the user.
   Put the text in `src/i18n/he.ts` and mark it `// TODO: text to be approved by the lecturer`.
   The user can change the choice later from the user card menu.
2. **Join workshop**: enter the workshop join code. Clear errors for a wrong or closed code.
3. **Team**: create a team (name) → shows the team code to share; or join a team with a team
   code. Clear errors for a full team (4) or wrong code. A student belongs to one team per workshop.
4. **Team project**: the chat screen now opens the team's project. Show the team name and
   member avatars in the header.
- The home screen shows the team, the project's real stage, and "continue".
- Remove "new chat" for students (one project per team). Keep the sidebar for navigation
  (home, project, settings) in the existing style.

## Step 5 — Shared live chat
- All team members see messages appear live (Firestore `onSnapshot` on the project's messages).
- Each student message shows the author's name/avatar.
- While the companion is answering a message, the composer is disabled for ALL team members,
  with a small "the companion is answering" note. The server refuses a new message for a
  project while a reply is in progress (return a clear 409 the UI handles).
- The companion's prompts do not change, but the conversation sent to Gemini includes the
  author's first name before each student message (e.g. `[Dana]: ...`) so it can tell members
  apart. The companion should not need to mention names; that's fine.
- Stage card, go-back control and persona chip work for every member; the first member to
  confirm moves the stage for the whole team.
- Daily limit: 50 companion replies per team per day (replace the per-user limit). Clear
  message in the UI when reached.

## Step 6 — Research events
Record these events in `projects/{projectId}/events` (server writes; the client sends a few
signals with the chat request):
| event | data |
| --- | --- |
| `message_sent` | authorUid, stage, length, `pasted` (bool), `pastedLength` |
| `stage_transition` | from, to, initiatedBy (`agent` / `student`), messagesInStage |
| `transition_suggested` / `transition_declined` | to |
| `shortcut_request` | kind, stage |
| `artifact_saved` | type, version number |
| `session_start` | authorUid (first message after 30+ minutes of inactivity by that user) |
Paste detection is in the composer: mark the message `pasted` if text was pasted into it, with
the pasted length. Events of users with `researchConsent.agreed == false` are still stored
(for the app) but are excluded from exports.

## Step 7 — Admin page (`/admin`)
Only for `admin` and `staff` (server-checked; others get 404). Hebrew, RTL, same design system.
- **Workshops**: list; admin can create (name → generated join code, shown big and copyable)
  and close/reopen.
- **Workshop view**: table of teams: team name, members (names), current stage (with the stage
  colour), messages count, shortcut requests count, last activity, persona saved yes/no.
  Sort by last activity. Auto-refresh every 30s or live.
- **Team view**: read-only: the full conversation (with authors), the stage history, the saved
  persona, the team's events timeline.
- **Export** (admin only): CSV downloads for a workshop: `messages.csv` and `events.csv`.
  Pseudonymised: replace user ids and names with stable codes (P001, P002…, T01, T02…),
  no emails, and only users who agreed to the research. Also `participants.csv` mapping codes to
  team codes and consent date (no names).
- Show the admin link in the sidebar only for admin/staff.

## Step 8 — Tests and evals
- Unit tests: role assignment from env, join codes, team size limit, the 409 "reply in progress",
  rules for the new collections (logic-level, no new dependencies), export pseudonymisation and
  consent filter, paste flag passed into events.
- Do not run `npm run evals` again unless the prompt-building code changed in a way that affects
  what Gemini receives (it does: author names). Then run it once.

## QA (light, at the end)
`qa-tester` checks only what it can without Google sign-in (pages that don't need auth, 401/404
on protected routes, the admin route is 404 for non-admins, layouts at 375px and 1280px on any
page reachable without sign-in or via a dev-only showcase). Fix what it finds, once.

## Final report (simple English)
1. What was built, step by step.
2. Decisions you made on your own.
3. The full new `firestore.rules`.
4. The env vars I must check in Vercel.
5. The cleanup script name and how to run it.
6. Eval table (if run) with replies, Hebrew written normally.
7. What qa-tester found and what you fixed.
8. A click-by-click checklist for me, including a test with TWO Google accounts (two browsers
   or one normal + one incognito window): create workshop as admin → join as student A →
   create team → join as student B with the team code → both see the chat live → admin sees
   the team and the conversation → export CSV.
