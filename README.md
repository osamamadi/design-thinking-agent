# Design Thinking Agent

A Socratic AI companion that guides student teams through a Design Thinking workshop. Hebrew (RTL) UI.
Next.js + Firebase (Auth + Firestore) + Gemini. The app always runs against the real Firebase project and the real
Gemini API. Deployed on Vercel: https://design-thinking-agent.vercel.app

## Project status (updated 2026-11-24, production-ready cleanup)

**Phase 1 is built and merged into `master`, but not finished.** All fake and mock code has been removed (no fake
Gemini provider, no dev mock mode, no `dev:all`): the app talks to the real Firebase project and real Gemini only.
The Firebase emulators remain configured in `firebase.json` for automated tests only.

### What we did in the first session

1. **Planned first.** Read `docs/phase-1.md` (the spec) and `docs/PLAN.md` (the product plan, in Arabic), inspected the
   existing Next.js 16 project, asked the owner three questions (extra dependencies, `src/` layout, saving the student
   message first) and got an approved plan.
2. **Foundation** (committed on `phase-1`):
   - Moved the app from `app/` to `src/app/` and changed the `@/*` alias to `./src/*`.
   - Installed the approved dependencies: `firebase`, `firebase-admin`, `@google/genai`, `framer-motion`, `react-markdown`,
     `remark-gfm`, `lucide-react`; dev: `firebase-tools`, `vitest`, `prettier`, `eslint-config-prettier`.
   - Added Firebase config (`firebase.json`, `.firebaserc`, `firestore.rules`), Prettier, ESLint and Vitest.
   - Wrote `CLAUDE.md` (project conventions) and `docs/phase-1-contract.md` (the contract both agents built against).
3. **Two agents built in parallel**, each in its own git worktree, and both were merged into `phase-1`:
   - **developer:** Google sign-in, the Firestore data layer (`src/lib/data/`), `/api/chat` (token check, streaming,
     retry with 1s/2s/4s backoff, stop, student message saved first), the real hooks, and unit tests.
   - **ui-designer:** the design system ("workshop wall" look, Rubik font, light and dark, Hebrew RTL), sign-in,
     onboarding slider, app shell with right-side sidebar, home, chat, stage journey bar, progress ring, badges and
     celebration, plus a dev-only `/dev/gamification` page.
4. **Merged and checked:** typecheck, lint, 65 tests and the production build pass. `npm ci` works on a fresh clone.
5. **Full QA in a real browser** (before the cleanup, against a scripted test model). Result: **FAIL**, with one high-severity bug and a
   few smaller ones (below). The rest passed: sign-in and redirects, onboarding, streaming chat, stop, retry,
   Firestore data and security rules, reduced motion, responsive layout, dark mode.
6. **Started fix loop 1 of 3, then stopped on purpose** at the owner's request. The fixes are unfinished.

### What we have now

- A working local app on branch `phase-1`: sign in with Google -> onboarding (first time only) -> home -> chat with
  streamed replies, stop and retry -> conversations in the sidebar that survive refresh -> stage bar, progress ring and
  badges with a celebration.
- Phase 2 (done on `master`): stage state on the conversation, Stage Manager rules, intensity levels, Gemini function
  calling (`update_artifact`, `record_evidence`, `suggest_stage_transition`, `flag_shortcut_request`), `POST /api/stage`, the full Empathy
  prompt and drafts for the other five stages (`prompts/`), and Empathy evals. See `docs/phase-2.md` and `docs/phase-2-contract.md`.
- Real Gemini and real Firebase are being connected step by step (see the git history).

### Known bugs (found by QA, not fixed yet)

| Bug                                                                                            | Severity | Area   |
| ---------------------------------------------------------------------------------------------- | -------- | ------ |
| First `/api/chat` call after server start took about 24s (probably a metadata-server probe)    | Medium   | logic  |
| Stage tooltip is clipped at the screen edges at 375px                                          | Medium   | visual |
| Composer has no 4000-character limit, so Retry on a too-long message never works               | Low      | UI     |
| Composer placeholder is left-aligned in RTL, and a stray scrollbar shows in the empty composer | Low      | visual |
| Unknown routes show Next's English 404 page                                                    | Low      | visual |
| After a reload, a message whose reply failed has no retry button                               | Low      | logic  |
| Loading screens never time out when Firestore is unreachable                                   | Low      | logic  |
| `javascript:` links in markdown render as a dead link; the "not sent" label is inaccurate      | Low      | UI     |

### What is still to do (next session)

1. **Finish connecting the real services** (Firebase env, Gemini, rules deploy, Vercel env vars).
2. **Finish fix loop 1.** Two unfinished, uncommitted drafts are still on disk under `.claude/worktrees/`
   (`agent-af29485de6a665376` = developer logic fixes, `agent-a79ae3f3540d9ac49` = UI fixes). Do not delete them.
   Review them, finish them, merge them into `phase-1`.
3. **Re-run full QA** in a real browser. At most 2 more fix loops, then ask the owner.
4. **Test what was not tested:** real Gemini end to end, real touch swipe, Safari and Firefox, a screen reader.
5. `master` is the main branch; the `phase-1` branch is kept for history.
6. Then **Phase 2** (not started): teams and projects, Stage Manager and stage logic, Socratic prompts and function
   calling, file uploads and the Project Brief, wireframes, admin page, research events. See `docs/PLAN.md`.

### Things to remember

- **Do not add or upgrade dependencies without asking.** Vitest is pinned to 4.1.12 because Vitest 5 needs
  `@types/node` 22+, and this project uses `@types/node` 20.
- **Do not edit files in `prompts/` without asking.**
- `.env.local` is git-ignored. Never commit it, and never put a secret in a `NEXT_PUBLIC_` variable.
- `public/templates/sela-form.pdf` is unrelated and stays uncommitted.
- More detail: `docs/progress-2026-11-24.md`, `docs/phase-1.md` (spec), `docs/phase-1-contract.md`, `CLAUDE.md`.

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
