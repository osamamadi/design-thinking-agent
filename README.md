# Design Thinking Agent

A Socratic AI companion that guides student teams through a Design Thinking workshop. Hebrew (RTL) UI.
Next.js + Firebase (Auth + Firestore) + Gemini. The app always runs against the real Firebase project and the real
Gemini API. Deployed on Vercel: https://design-thinking-agent.vercel.app

## Where the project stands (updated 2026-11-30)

**Read this first if you are coming back to the project.** The newest work is on the branch **`phase-5`**, pushed to
GitHub on 2026-11-30. It has **not** been merged into `master`, and `master` stops before it. It is unfinished: Phase 5
failed QA and is not fixed yet. It has not been released to the production site, and the new Firestore rules have not
been deployed. The wireframe work is on a separate branch, also on GitHub and not yet merged into `phase-5`.

### Done and on `master`

- Google sign-in, onboarding, research consent, workshops with 6-digit join codes, team rooms with passwords.
- Shared team chat with streamed replies, a 50-replies-per-day team limit, and a safety stop after a Gemini 429.
- The six-stage bar. Stage changes are decided by server code and confirmed by the team.
- Companion prompts and server checks for Empathy, Define, Ideate (divergent) and Ideate (convergent), with the
  "העבודה שלנו" panel and badges. Prototype and Test still have draft prompts only.
- Admin pages, CSV research export, "View as student".
- Mock pages for a new design under `/dev/redesign`. The look was **approved on 2026-11-30**; it is not on the real
  screens yet (Phase 7).

### On `phase-5`, not yet on `master`

- **Approved plan:** [docs/roadmap.md](docs/roadmap.md) (Phases 5-15), [docs/tools.md](docs/tools.md) (tools per
  stage), [docs/prompt-changes.md](docs/prompt-changes.md) (approved prompt text; only Part A is applied so far).
- **Phase 5, customer Project Brief** ([contract](docs/phase-5-contract.md)): **built and merged, not finished:** full QA
  failed on 2026-11-30 (lost conflict comparisons, phone removal damaging dates, keyboard focus under the footer, and
  smaller defects); repair round 1 of 3 was **stopped before any fix was made** (paused on 2026-11-30). The `/brief` form (save conflicts, restored unsaved text, removal of emails and phone numbers), the brief
  in the companion's prompt, versions recorded on messages and stage moves, server-only storage, admin view, export.
- **A fix for `npm run dev`:** Tailwind now searches only `src/`. Without this, the dev server in the main folder
  never finished loading a page, probably because it searched the copies in `.claude/worktrees/`.
- Checks run on the merged code on 2026-11-30: typecheck, lint, 634 tests, `evals:dry` and build passed;
  14 emulator security-rules tests passed (see the Java note below).

### In progress, on its own branch

- **JSON wireframes** ([contract](docs/wireframe-contract.md)): validator, renderer, editor and `/dev/wireframe`, on
  branch `worktree-agent-a9772edd75c93c729` (on GitHub, not merged). First full QA **failed** (4 medium and 10 low defects; the 5
  acceptance criteria passed). Layout, right-to-left and logic fixes are now committed there (repair round 1 of 3). The
  second QA was **stopped before it reported** (2026-11-30). It still needs that QA and a merge into `phase-5`. Saving wireframes and the companion tool come in Phase 10.

### Paused here (2026-11-30): how to pick it up

All coding and testing agents are stopped. All their work is committed, and nothing is left running.

1. **Fix Phase 5** (nothing fixed yet). The defects from full QA:
   - serious: a later teammate save, or reopening a restored draft, silently drops an unresolved conflict comparison;
     phone removal damages dates and times;
   - also: some ordinary phone formats are kept; keyboard focus hides under the sticky footer on `/brief`; focus is
     lost after conflict buttons and Save; the saved / removed-contacts message may not be announced; the counter can
     disagree with the server; the pasted count is lost with a restored draft; contact removal is slow on very large
     input; the work panel can briefly show "not based on real data"; a very long name overflows; invisible-only
     findings count as a finding; the rules tests try no delete.
   - The [Phase 5 contract](docs/phase-5-contract.md) already has the new rules ("Amended after QA"): recognise real
     phone shapes without touching dates, and keep Save disabled while a comparison is unresolved.
   - Order: logic first, then layout and focus, then full QA again.
2. **Wireframes:** run the second full QA on branch `worktree-agent-a9772edd75c93c729`, then merge it into `phase-5`.
3. **Then Phase 6.**

### How to run what is on `phase-5`

- `git checkout phase-5`, then `npm run dev`. Pages with made-up data (development only): `/dev/brief`,
  `/dev/artifacts`, `/dev/admin`, `/dev/flow`, `/dev/gamification`, `/dev/redesign`.
- `npm run test:rules` runs the Firestore rules tests in the local emulator (needs Java 21; never touches the real
  project). On the current Windows machine it fails unless Java is given a suitable temp folder
  (`JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=<folder>`, a folder outside `%LOCALAPPDATA%`). A fix that needs no
  setup is committed on the wireframe branch and arrives when that branch is merged.
- **Local development writes to the real Firebase project.** Use a test workshop.
- **While Gemini is on the free tier, type only made-up data.** Google may use free-tier content and have people
  review it. Do not put real students or real customer information in, locally or on the deployed site.

### Not tested yet

- **The AI with a real model.** No phase waits for it. The cases to try later are listed in
  [docs/LIVE_CHECKS.md](docs/LIVE_CHECKS.md). The Phase 4 real Gemini check was also never confirmed complete.
- Signed-in screens for Phase 5 (they need a Google sign-in), real phones and touch, screen readers, Safari and
  Firefox.

### What is next, in order

1. Finish Phase 5 QA and fixes; finish the wireframe fixes, re-test and merge them into `phase-5`.
2. **Phase 6:** one AI layer for Gemini and OpenAI (add the `openai` package, approved), one tool per saved item,
   and `LLM_PROVIDER=mock` (development only) to click through every stage without tokens.
3. **Phase 7:** apply the approved design.
4. **Phases 8-11:** deeper Empathy and Define, both Ideate stages, Prototype (with wireframes), Test.
   Text checks warn and never reject.
5. **Phases 12-14:** delayed suggestions, research events and the end survey (needs the paper's questionnaire file
   and the consent text), PDF/Word upload (new libraries need approval), polish.
6. **Phase 15:** switch to OpenAI with the lecturer's paid key, run the live checks, tune prompts, set a spending
   limit, pilot.

Merging into `master`, pushing and deploying always wait for the owner's approval.

### Older known bugs

From the Phase 1 QA, not rechecked since (Phase 14 will recheck them): slow first `/api/chat` call; no 4000-character
limit in the chat composer; composer placeholder alignment and a stray scrollbar in right-to-left; no retry button
after a reload for a failed reply; loading screens never time out when Firestore is unreachable; `javascript:` links
show as dead links. The git history shows later work on two others (clipped tooltips at 375px, English 404 page).

### Things to remember

- **Do not add or upgrade dependencies without asking.** Vitest is pinned to 4.1.12 because Vitest 5 needs
  `@types/node` 22+, and this project uses `@types/node` 20.
- **Do not edit files in `prompts/` without asking.** (Edits listed in the approved plan are allowed.)
- `.env.local` is git-ignored. Never commit it, and never put a secret in a `NEXT_PUBLIC_` variable.
- `public/templates/sela-form.pdf` is unrelated and stays uncommitted.
- Folders under `.claude/worktrees/` are working copies used by the coding agents. Two old ones
  (`agent-af29485de6a665376`, `agent-a79ae3f3540d9ac49`) hold unfinished Phase 1 drafts; do not delete them without
  checking.
- History of the first sessions: `docs/progress-2026-11-24.md`, `docs/phase-1.md` to `docs/phase-4-report.md`.

## Run locally

Written for someone who has never run the project. Works on Windows (PowerShell), macOS and Linux.

### 1. Prerequisites

| Tool    | Version     | Check           | Install             |
| ------- | ----------- | --------------- | ------------------- |
| Node.js | 20 or newer | `node -v`       | https://nodejs.org  |
| Git     | any         | `git --version` | https://git-scm.com |

### 2. Install

```bash
git clone https://github.com/osamamadi/design-thinking-agent.git
cd design-thinking-agent
npm install
```

### 3. Configure the environment

Create a file named `.env.local` in the project root (it is git-ignored; never commit it). The variables it needs
are listed below. Get the values from the project owner; do not paste them in chat, issues or commits.

**Public web config of the Firebase project** (sent to the browser; configuration, not secrets):

| Variable                                   | What it is                                   |
| ------------------------------------------ | -------------------------------------------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`             | Web API key of the Firebase web app          |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`         | Auth domain (`<project-id>.firebaseapp.com`) |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`          | Firebase project id                          |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`      | Storage bucket name                          |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Messaging sender id                          |
| `NEXT_PUBLIC_FIREBASE_APP_ID`              | Firebase web app id                          |

**Server only, SECRET** (Firebase Admin service account and Gemini; never give these a `NEXT_PUBLIC_` prefix):

| Variable                | What it is                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `FIREBASE_PROJECT_ID`   | Project id from the service-account JSON                                                        |
| `FIREBASE_CLIENT_EMAIL` | `client_email` from the service-account JSON                                                    |
| `FIREBASE_PRIVATE_KEY`  | `private_key` from the JSON, in double quotes, with line breaks written as `\n`                 |
| `GEMINI_API_KEY`        | Google AI Studio key (https://aistudio.google.com/apikey)                                       |
| `GEMINI_MODEL`          | Model id, read from here and never hardcoded; use any model your key can access                 |
| `ADMIN_EMAILS`          | Comma-separated emails that get the `admin` role (case-insensitive, verified Google email only) |

There are exactly two roles: `admin` (from `ADMIN_EMAILS`) and `student` (everyone else). The former `staff` role and
its `STAFF_EMAILS` variable were removed on 2026-11-25: the variable is no longer read (it can be deleted from
`.env.local` and Vercel), and a stored `users/{uid}.role` of `"staff"` is read as `student` and rewritten on the next
sign-in.

The same names must be set in the Vercel project (Production) for the deployed site. Two Vercel-only settings are also
needed, otherwise `/api/chat` answers 500 (`firebase-admin` loads the ES-only `jose` package through `require()`):

- Project setting **Node.js Version = 24.x** (the Firebase packages ask for Node 24.12 or newer).
- Environment variable `NODE_OPTIONS=--experimental-require-module` (Production).

### 4. Start

```bash
npm run dev
```

Open http://localhost:3000 and click "Sign in with Google" (a real Google sign-in against the Firebase project).
The first sign-in shows the onboarding slider; later sign-ins skip it.

### Other commands

`npm test` (Vitest) · `npm run lint` · `npm run typecheck` · `npm run format` · `npm run build`

`npm run test:rules` runs the Firestore rules tests on the emulator (Java needed); on Windows it points Java's socket folder (`jdk.net.unixdomain.tmpdir`) at a temporary `.uds-*` folder in the project, because sockets under `%LOCALAPPDATA%\Temp` can fail there, and deletes it afterwards.

`npm run evals` runs the Empathy evals in `evals/empathy/` against the REAL Gemini (costs a little; needs `.env.local`; paced, and a turn that hits the rate limit is re-sent after a wait):

- the 8 single-turn scenarios (`scenarios/`, one model call each), and
- two multi-turn conversations (`conversations/`), replayed message by message on one store with the state carried over:
  `lazy-student` (one-word answers, no source, asks for a persona; after EVERY turn no persona saved, no transition suggested, one question, at most 3 sentences)
  and `diligent-student` (names interviews, writes a real persona; the persona is saved and the transition is suggested in a LATER turn).

`npm run evals:dry` runs the same pipeline offline with a scripted model (no key, no cost). In PowerShell set `$env:EVALS_TOOL_FOLLOW_UP='1'` before `npm run evals` to also exercise the production follow-up call, used when the model returns a tool call without text, in the single-turn scenarios (the conversations always use it).

### Admin API

The `/admin` pages read everything through these routes (ID token in `Authorization: Bearer <token>`, `Cache-Control: no-store`).
A missing or invalid token answers 401; a signed-in user who is not an admin answers 404 `{ ok: false, code: "not_found" }`.
The admin role comes from `ADMIN_EMAILS` (above).

| Route                                                                  | Method | Role  |
| ---------------------------------------------------------------------- | ------ | ----- |
| `/api/admin/workshops`                                                 | GET    | admin |
| `/api/admin/workshops` `{ name }` (1-80 characters)                    | POST   | admin |
| `/api/admin/workshops/[id]`                                            | GET    | admin |
| `/api/admin/workshops/[id]` `{ status: "open" \| "closed" }`           | PATCH  | admin |
| `/api/admin/teams/[id]`                                                | GET    | admin |
| `/api/admin/workshops/[id]/export?file=messages\|events\|participants` | GET    | admin |

The exports are UTF-8 CSV files with a BOM (Excel shows Hebrew correctly). They contain only students who agreed to the
research, with stable codes (`P001`, `T01`) instead of names, emails and ids. Message text is exported as written: a
name a student typed inside a message is not removed.

### View as (admin testing)

A real admin (from `ADMIN_EMAILS`) can look at the app as a student with his own Google account: the
"צפייה כ…" control at the bottom of the sidebar (also in the mobile menu) switches between Admin / Student, and an
amber "צופה כ: …" strip stays on every screen while the view is not Admin (one click goes back). The choice is kept per
browser (`localStorage` key `dt-view-as`) and is cleared on sign-out.

- It only LOWERS privileges. Every API call sends the header `x-view-as`; the server honours it only when the caller's
  real role is admin and uses the lower of the two roles for every check. Students sending it get nothing.
  Only `admin` and `student` are valid views; anything else (including a leftover `staff` from before 2026-11-25, in the
  header or in `dt-view-as`) is ignored, and the client removes such a stored value.
  `users/{uid}.role` always stores the real role. `POST /api/session` answers `{ role, realRole }` (effective + real).
- Student view: every admin route answers 404, and the student flow (consent, join, team, chat) works as for a student.
- Data created in student view is REAL: the consent choice, the workshop and team membership, and the chat messages are
  saved on the admin's own account and show up in the workshop (and in the exports, if he agreed to the research).

The Firebase emulators (`firebase.json`, started with the local `firebase-tools`) exist only for automated tests, for
example security-rules tests. The app itself never uses them.

### Gemini quota safety net

Every call to Gemini goes through one circuit breaker per server instance (`src/lib/gemini/breaker.ts`).
The first HTTP 429 (quota / rate limit) is never retried, and for the next 60 seconds that instance
sends **no** call to Gemini: chat requests in that window fail at once with the "companion is busy"
message (the student message stays saved; the retry button works after a minute). The server log
shows `[gemini] 429 received ...` and `[gemini] call refused ...` lines with counts only.
The real eval runners use the same breaker (30 minute window) and never re-send a rate-limited turn.
Why: every 429 still counts as a request on the Gemini usage page.

### Troubleshooting

- `/api/chat` answers 500: a server variable is missing; the server log names the missing ones (never their values).
- Chat shows a generic error: check `GEMINI_API_KEY` / `GEMINI_MODEL` and restart `npm run dev` (env is read at start).
- Sign-in popup fails: check the `NEXT_PUBLIC_FIREBASE_*` values and that `localhost` is an authorized domain in Firebase Auth.
