# Design Thinking Agent

A Socratic AI companion that guides student teams through a Design Thinking workshop. Hebrew (RTL) UI.
Phase 1 runs entirely on your machine: Next.js + Firebase emulators + Gemini. Nothing is deployed.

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
