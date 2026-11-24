# Design Thinking Agent

A Socratic AI companion that guides student teams through a Design Thinking workshop. Hebrew (RTL) UI.
Phase 1 runs entirely on your machine: Next.js + Firebase emulators + Gemini. Nothing is deployed.

## Project status (updated 2026-11-24)

**Phase 1 (local foundation) is built but not finished and not released.** The work lives on the git branch
`phase-1`. Nothing is merged into `master`, nothing is deployed. Firebase work is **postponed by the owner**, so
the next session should not continue on Firebase until the owner says so.

### What we did in the first session

1. **Planned first.** Read `docs/phase-1.md` (the spec) and `docs/PLAN.md` (the product plan, in Arabic), inspected the
   existing Next.js 16 project, asked the owner three questions (extra dependencies, `src/` layout, saving the student
   message first) and got an approved plan.
2. **Foundation** (committed on `phase-1`):
   - Moved the app from `app/` to `src/app/` and changed the `@/*` alias to `./src/*`.
   - Installed the approved dependencies: `firebase`, `firebase-admin`, `@google/genai`, `framer-motion`, `react-markdown`,
     `remark-gfm`, `lucide-react`; dev: `firebase-tools`, `vitest`, `prettier`, `eslint-config-prettier`.
   - Added Firebase emulator config (`firebase.json`, `.firebaserc`, `firestore.rules`, demo project
     `demo-design-thinking-agent`), `.env.local.example`, Prettier, ESLint, Vitest, and the cross-platform
     `npm run dev:all` script (`scripts/dev-all.mjs`).
   - Wrote `CLAUDE.md` (project conventions) and `docs/phase-1-contract.md` (the contract both agents built against).
3. **Two agents built in parallel**, each in its own git worktree, and both were merged into `phase-1`:
   - **developer:** Google sign-in on the Auth emulator, the Firestore data layer (`src/lib/data/`), `/api/chat`
     (token check, streaming, retry with 1s/2s/4s backoff, stop, student message saved first), a fake Gemini provider for
     testing, the real hooks, and 65 unit tests.
   - **ui-designer:** the design system ("workshop wall" look, Rubik font, light and dark, Hebrew RTL), sign-in,
     onboarding slider, app shell with right-side sidebar, home, chat, stage journey bar, progress ring, badges and
     celebration, plus a dev-only `/dev/gamification` page.
4. **Merged and checked:** typecheck, lint, 65 tests and the production build pass. `npm ci` works on a fresh clone.
5. **Full QA in a real browser** (with the fake Gemini provider). Result: **FAIL**, with one high-severity bug and a
   few smaller ones (below). The rest passed: sign-in and redirects, onboarding, streaming chat, stop, retry,
   Firestore data and security rules, reduced motion, responsive layout, dark mode.
6. **Started fix loop 1 of 3, then stopped on purpose** at the owner's request. The fixes are unfinished.

### What we have now

- A working local app on branch `phase-1`: sign in (emulator) -> onboarding (first time only) -> home -> chat with
  streamed replies, stop and retry -> conversations in the sidebar that survive refresh -> stage bar, progress ring and
  badges with a celebration.
- The companion uses a **placeholder prompt** (`prompts/base.md`). Stage logic and Socratic prompts are Phase 2+.
- Real Gemini has **not** been tested (no API key yet). Chat was tested with `GEMINI_FAKE=1`.

### Known bugs (found by QA, not fixed yet)

| Bug | Severity | Area |
| --- | --- | --- |
| Badges are wiped every second message (an empty badge set overwrites the saved one in `src/lib/data/turns.ts`) | **High** | logic |
| First `/api/chat` call after server start took about 24s (probably a metadata-server probe) | Medium | logic |
| Stage tooltip is clipped at the screen edges at 375px | Medium | visual |
| Composer has no 4000-character limit, so Retry on a too-long message never works | Low | UI |
| Composer placeholder is left-aligned in RTL, and a stray scrollbar shows in the empty composer | Low | visual |
| Unknown routes show Next's English 404 page | Low | visual |
| After a reload, a message whose reply failed has no retry button | Low | logic |
| Loading screens never time out when Firestore is unreachable | Low | logic |
| `javascript:` links in markdown render as a dead link; the "not sent" label is inaccurate | Low | UI |

### What is still to do (next session)

1. **Decide with the owner when to resume** (Firebase work is postponed).
2. **Finish fix loop 1.** Two unfinished, uncommitted drafts are still on disk under `.claude/worktrees/`
   (`agent-af29485de6a665376` = developer logic fixes, `agent-a79ae3f3540d9ac49` = UI fixes). Do not delete them.
   Review them, finish them, merge them into `phase-1`.
3. **Re-run full QA** in a real browser. At most 2 more fix loops, then ask the owner.
4. **Test what was not tested:** real Gemini with a real `GEMINI_API_KEY`, a clean Ctrl+C shutdown of
   `npm run dev:all` (emulator data export), real touch swipe, Safari and Firefox, a screen reader.
5. **Ask the owner for approval** before merging `phase-1` into `master`.
6. Then **Phase 2** (not started): teams and projects, Stage Manager and stage logic, Socratic prompts and function
   calling, file uploads and the Project Brief, wireframes, admin page, research events. See `docs/PLAN.md`.

### Things to remember

- **Do not add or upgrade dependencies without asking.** Vitest is pinned to 4.1.12 because Vitest 5 needs
  `@types/node` 22+, and this project uses `@types/node` 20.
- **Do not edit files in `prompts/` without asking.**
- `dev:all` needs ports 3000, 4000, 8080 and 9099 free. Port 4000 clashed with the `signatures-app` project once.
- `.env.local` is git-ignored and currently has `GEMINI_FAKE=1`.
- `public/templates/sela-form.pdf` is unrelated and stays uncommitted.
- More detail: `docs/progress-2026-11-24.md`, `docs/phase-1.md` (spec), `docs/phase-1-contract.md`, `CLAUDE.md`.

## Run locally

Written for someone who has never run the project. Works on Windows (PowerShell), macOS and Linux.

### 1. Prerequisites

| Tool           | Version                                        | Check           | Install              |
| -------------- | ---------------------------------------------- | --------------- | -------------------- |
| Node.js        | 20 or newer                                    | `node -v`       | https://nodejs.org   |
| Java (JRE/JDK) | 11 or newer (needed by the Firebase emulators) | `java -version` | https://adoptium.net |
| Git            | any                                            | `git --version` | https://git-scm.com  |

The Firebase CLI (`firebase-tools`) is installed locally by `npm install`; no global install is needed.

### 2. Install

```bash
git clone <repo-url>
cd design-thinking-agent
npm install
```

### 3. Configure

Copy the example env file and add your Gemini key (get one at https://aistudio.google.com/apikey):

```bash
# macOS / Linux / Git Bash
cp .env.local.example .env.local
# Windows PowerShell
Copy-Item .env.local.example .env.local
```

Open `.env.local` and set `GEMINI_API_KEY`. `GEMINI_MODEL` is pre-filled; change it to any model your key can use.
No key yet? Set `GEMINI_FAKE=1` to chat against a built-in fake companion.

### 4. Start everything

```bash
npm run dev:all
```

This starts the Firebase Auth + Firestore emulators and the Next.js dev server together. Wait for
"Emulators ready" and then the Next.js "Ready" line. Press Ctrl+C once to stop both
(emulator data is saved to `.emulator-data/` and restored on the next start; delete that folder to reset).

| What                                | URL                   |
| ----------------------------------- | --------------------- |
| App                                 | http://localhost:3000 |
| Emulator UI (users, Firestore data) | http://localhost:4000 |

### 5. Sign in

Click "Sign in with Google". A popup from the **Auth emulator** opens: choose "Add new account", press
"Auto-generate user information", then "Sign in with Google.com". No real Google account is involved.
The first sign-in shows the onboarding slider; later sign-ins skip it.

### Other commands

`npm test` (Vitest) · `npm run lint` · `npm run typecheck` · `npm run format` · `npm run build`

### Troubleshooting

- "Java was not found": install Java 11+ and reopen the terminal.
- Port already in use (3000, 4000, 8080, 9099): stop the other process, or a previous `dev:all` that did not exit.
- Chat shows a generic error: check `GEMINI_API_KEY` / `GEMINI_MODEL` in `.env.local` and restart `dev:all` (env is read at start).
