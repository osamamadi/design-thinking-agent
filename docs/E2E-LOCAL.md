# Local end-to-end run (emulators + scripted model)

A signed-in walk through the whole app in a real browser, with 2-3 test accounts, **no real Firebase
and no real Gemini**: join a workshop, open a room, walk all 6 stages, the admin closes the workshop,
`/end`, questionnaire, export. Dev only.

## What is different from `npm run dev`

Two switches, both OFF unless set, both refused in production:

| Switch                        | Effect                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_USE_EMULATORS=1` | Browser and Admin SDK use the local Auth (127.0.0.1:9099) and Firestore (127.0.0.1:8080) emulators      |
| `DTA_SCRIPTED_MODEL=1`        | `/api/chat` answers from the evals' scripted replies (`src/lib/gemini/scripted.ts`), no network, no key |

Safety (`src/lib/firebase/dev-switches.ts`, tested in `dev-switches.test.ts` / `scripted.test.ts`):

- With `NODE_ENV=production` either switch **throws**: `next build` / `next start` stop while loading
  `next.config.ts`, the server stops in `src/instrumentation.ts`, the browser client throws on first use.
- Both switches require a `demo-*` project id (`FIREBASE_PROJECT_ID`, and `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
  for the emulators) and refuse `design-thinking-agent`. A `demo-*` project can only exist in the emulators.
- With the switches on, the code never reads `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` or
  `GEMINI_API_KEY`. `npm run e2e:dev` also sets every variable the app reads to a demo/dummy value, and a
  value set in the shell wins over `.env.local`, so no real key is loaded even when `.env.local` exists.

## Needs

Node 20+, `npm ci`, Java 21 (Firestore emulator). Stop any other `next dev` running **in the same folder**
(Next allows one dev server per folder). Other projects on ports 3000/4000/4400/4500 are fine.

## Run (PowerShell, cmd, macOS, Linux: same commands)

Three terminals:

```bash
npm run e2e:emulators   # 1. Auth + Firestore emulators (demo-dta, no UI; Ctrl+C stops and cleans up)
npm run e2e:dev         # 2. next dev on the first free port from 3020; prints the URL
npm run e2e:seed        # 3. test accounts + an open workshop; prints the join code and join link
```

`e2e:emulators` refuses to start if 9099, 8080 or 4410 is taken. On Windows it points Java's socket
folder at a temporary `.uds-*` folder in the project (sockets under `%LOCALAPPDATA%` fail on this machine,
see `scripts/test-rules.mjs`); the same folder holds a generated emulator config (UI off, hub 4410, logging
4510). If the process is killed instead of Ctrl+C, delete the leftover `.uds-*` folder by hand.

Pick the port yourself: `node scripts/e2e-local.mjs dev 3030`. Seed another server:
`node scripts/e2e-local.mjs seed http://localhost:3030` (default: the URL `e2e:dev` saved).

## Test accounts

Google accounts of the Auth emulator (verified emails, no password). Admin = `ADMIN_EMAILS`, set by `e2e:dev`.

| Email               | Name      | Role    |
| ------------------- | --------- | ------- |
| `admin@e2e.test`    | Admin E2E | admin   |
| `student1@e2e.test` | Dana      | student |
| `student2@e2e.test` | Yossi     | student |
| `student3@e2e.test` | Maya      | student |

Signing in, two ways:

1. **The real button.** "Continue with Google" opens the emulator's own popup, which lists the seeded
   accounts; click one. Works in a normal browser window. (In an automated browser that opens the popup
   in the same tab, it fails with "No matching frame": use 2.)
2. **Console helper** (exists only with the emulator switch on), on the sign-in page after it loaded:
   `await window.__dtaE2E.signIn("student1@e2e.test", "Dana")`

One browser, several accounts at once: each origin keeps its own sign-in. Use
`http://localhost:PORT` for Dana, `http://team.localhost:PORT` for Yossi, `http://admin.localhost:PORT` for the
admin (Chrome resolves `*.localhost` to this machine; Next allows those origins in dev).

## The walk

1. Each student: sign in, skip onboarding, open the join link (`/join/<code>`), consent, then Dana opens a
   room (any name, any password, e.g. `e2e-room-1`) and Yossi joins it with that password.
2. In `/chat`, send the **scripted messages** of each stage, in order (either student may send any of them):
   `npm run e2e:messages` prints them (`node scripts/e2e-local.mjs messages out.md` writes a UTF-8 file, better
   for Hebrew in a Windows console). They come from the evals' diligent conversations:
   Empathy `evals/empathy/conversations/diligent-student.json`, then `diligent-team.json` of `define`,
   `ideate-divergent`, `ideate-convergent`, `prototype`, `test`.
   The last message of each stage brings the "move on?" card: click **"כן, עוברים"**.
   Any other text gets a generic scripted question and no tool call (nothing is saved).
3. Admin (`admin.localhost`): `/admin`, "סגירת הסדנה", confirm.
4. A student reloads: redirected to `/end`, summary of all six stages, questionnaire, send.
5. Admin: open the workshop, download `messages.csv`, `events.csv`, `participants.csv`, `questionnaire.csv`.

The same walk runs offline in `npm test` (`evals/e2e-local/scripted-flow.test.ts`): a team of two, all
six stages, real chat turn, prompts and stage action, scripted model.

## Reset

```bash
npm run e2e:reset   # deletes every account and document of demo-dta in the running emulators
npm run e2e:seed    # fresh accounts + workshop
```

Stopping the emulators also drops all data (nothing is exported or imported).

After `e2e:reset`, a browser origin you used before (for example `http://localhost:3000`) still holds
the old sign-in in its storage. Until you sign in again it logs `auth/invalid-refresh-token` and a
Firestore internal assertion error in the console. This is stale browser storage, not an app bug.
Clear the site data (DevTools > Application > Storage > Clear site data) or use a fresh browser
profile before signing in, and the errors do not appear.

## Do not build while the dev server runs

Never run `next build` (or `npm run build`) in this folder while the e2e dev server is up. The build
writes to the same `.next` folder and puts the dev server into a reload loop. Stop the dev server
first, or build from a separate checkout.
